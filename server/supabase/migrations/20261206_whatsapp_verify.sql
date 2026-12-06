-- Riseroom · verify a member's phone number for free with WhatsApp.
-- The member taps "Verify my number", WhatsApp opens with "VERIFY 123456", they send it to +234 724 051 7341.
-- The message comes from their real WhatsApp number, so it proves the number is theirs. Incoming messages are free.
-- One WhatsApp number can verify only one Riseroom account (one person, one account). Safe to run more than once.

create table if not exists public.dee_phone_verifications (
  auth_user_id uuid primary key,
  wa_id text not null unique,             -- e.g. 2348031234567
  verified_at timestamptz not null default now()
);
alter table public.dee_phone_verifications enable row level security;
drop policy if exists dee_phone_verifications_own on public.dee_phone_verifications;
create policy dee_phone_verifications_own on public.dee_phone_verifications for select to authenticated using (auth_user_id = auth.uid());

create table if not exists public.dee_phone_verify_codes (
  auth_user_id uuid primary key,
  code text not null,
  created_at timestamptz not null default now()
);
alter table public.dee_phone_verify_codes enable row level security;

-- the app asks for a code (valid 30 minutes)
create or replace function public.dee_phone_verify_start()
returns jsonb language plpgsql volatile security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); v_code text;
begin
  if v_me is null then raise exception 'Please sign in again.' using errcode = '42501'; end if;
  v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
  insert into public.dee_phone_verify_codes (auth_user_id, code, created_at) values (v_me, v_code, now())
  on conflict (auth_user_id) do update set code = excluded.code, created_at = now();
  return jsonb_build_object('code', v_code, 'text', 'VERIFY ' || v_code, 'whatsapp', '2347240517341');
end $$;
grant execute on function public.dee_phone_verify_start() to authenticated;

-- the app checks whether the number is verified
create or replace function public.dee_phone_verify_status()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); r record;
begin
  if v_me is null then return jsonb_build_object('verified', false); end if;
  select wa_id, verified_at into r from public.dee_phone_verifications where auth_user_id = v_me;
  if not found then return jsonb_build_object('verified', false); end if;
  return jsonb_build_object('verified', true, 'phone', '0' || right(r.wa_id, 10), 'verified_at', r.verified_at);
end $$;
grant execute on function public.dee_phone_verify_status() to authenticated;

-- the WhatsApp bot hands over "VERIFY 123456" and the sender's number
create or replace function public.dee_wa_verify_code(p_wa text, p_code text)
returns jsonb language plpgsql volatile security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_wa text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'); v_uid uuid; v_other uuid; v_name text;
begin
  select auth_user_id into v_uid from public.dee_phone_verify_codes
   where code = trim(coalesce(p_code, '')) and created_at > now() - interval '30 minutes' limit 1;
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select auth_user_id into v_other from public.dee_phone_verifications where wa_id = v_wa and auth_user_id <> v_uid;
  if v_other is not null then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  insert into public.dee_phone_verifications (auth_user_id, wa_id, verified_at) values (v_uid, v_wa, now())
  on conflict (auth_user_id) do update set wa_id = excluded.wa_id, verified_at = now();
  delete from public.dee_phone_verify_codes where auth_user_id = v_uid;
  begin   -- keep the profile phone in step with the verified number
    update public.dee_artist_accounts set phone = '0' || right(v_wa, 10) where auth_user_id = v_uid;
  exception when others then null;
  end;
  select display_name into v_name from public.dee_artist_accounts where auth_user_id = v_uid;
  return jsonb_build_object('ok', true, 'name', v_name);
end $$;
revoke all on function public.dee_wa_verify_code(text, text) from public, anon, authenticated;
grant execute on function public.dee_wa_verify_code(text, text) to service_role;

-- the help desk now finds members by their verified WhatsApp number first
create or replace function public.dee_wa_member_context(p_wa text)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_d text := right(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), 10); v_n int; v_uid uuid; v_name text; v_since timestamptz;
  v_earn bigint := 0; v_added bigint := 0; v_owed bigint := 0; v_bal bigint := 0; v_early int := 0; v_today int := 0; v_total bigint := 0; v_wd jsonb;
begin
  if length(v_d) < 10 then return jsonb_build_object('found', false); end if;
  -- a WhatsApp-verified number wins; otherwise the phone number typed in the profile
  select auth_user_id into v_uid from public.dee_phone_verifications where right(regexp_replace(wa_id, '\D', '', 'g'), 10) = v_d limit 1;
  if v_uid is null then
    select count(*) into v_n from public.dee_artist_accounts where right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_d;
    if v_n <> 1 then return jsonb_build_object('found', false, 'reason', case when v_n > 1 then 'several accounts use this number' else 'no Riseroom account has this phone number' end); end if;
    select auth_user_id into v_uid from public.dee_artist_accounts where right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_d;
  end if;
  select display_name, created_at into v_name, v_since from public.dee_artist_accounts where auth_user_id = v_uid;
  select coalesce(sum(amount_kobo), 0) into v_earn from public.dee_earning_ledger where auth_user_id = v_uid and status = 'available';
  begin select coalesce(balance_kobo, 0) into v_added from public.dee_wallet_credits where auth_user_id = v_uid; exception when others then v_added := 0; end;
  begin select coalesce(owed_kobo, 0) into v_owed from public.dee_wallet_debts where auth_user_id = v_uid; exception when others then v_owed := 0; end;
  begin v_bal := public.dee__balance_total(v_uid); exception when others then v_bal := v_earn + coalesce(v_added, 0) - coalesce(v_owed, 0); end;
  begin
    select count(*) into v_early from public.dee_balance_spends where auth_user_id = v_uid and purpose = 'early_withdrawal_fee'
       and created_at >= date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  exception when others then v_early := 0; end;
  begin
    select count(*) into v_today from public.dee_listen_events where listener_id = v_uid
       and listened_on = (now() at time zone 'Africa/Lagos')::date and coalesce(counted, true);
    select count(*) into v_total from public.dee_listen_events where listener_id = v_uid;
  exception when others then null; end;
  select coalesce(jsonb_agg(x order by x->>'requested_at' desc), '[]'::jsonb) into v_wd from (
    select jsonb_build_object(
      'amount_naira', amount_kobo / 100,
      'requested_at', to_char(created_at at time zone 'Africa/Lagos', 'DD Mon YYYY HH24:MI'),
      'status', case
        when status = 'paid' and coalesce(admin_note, '') like 'Confirmed by the bank%' then 'sent and confirmed by the bank'
        when status = 'paid' then 'sent to the bank by TURBO Pay'
        when status = 'pending' and coalesce(admin_note, '') like 'Auto payout:%' then 'waiting for a quick check by the team (usually within 24 hours)'
        when status = 'pending' then 'being sent'
        when status = 'rejected' then 'returned to the Riseroom balance'
        else status end) as x
      from public.dee_earning_withdrawals where auth_user_id = v_uid order by created_at desc limit 3) t;
  return jsonb_build_object('found', true, 'name', v_name, 'member_since', to_char(v_since, 'Mon YYYY'),
    'balance_naira', v_bal / 100, 'earnings_naira', greatest(v_earn, 0) / 100, 'added_money_naira', coalesce(v_added, 0) / 100,
    'owed_naira', coalesce(v_owed, 0) / 100, 'early_withdrawals_left_this_month', greatest(3 - v_early, 0),
    'next_free_withdrawal', public.dee__next_withdraw_day(), 'paid_listens_today', v_today, 'songs_played_total', v_total,
    'level', coalesce(public.dee__level(v_total) ->> 'name', 'Newbie'), 'recent_withdrawals', v_wd);
end $$;
revoke all on function public.dee_wa_member_context(text) from public, anon, authenticated;
grant execute on function public.dee_wa_member_context(text) to service_role;

select 'WhatsApp number verification ready' as done;
