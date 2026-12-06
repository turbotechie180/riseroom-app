-- TURBO help desk on WhatsApp (+234 724 051 7341): a free menu bot, no AI.
-- Chat memory, a monthly reply cap (Meta's 1,000 free replies) and a member look-up by phone.
-- Used only by the turbo-whatsapp Edge Function (service role). Safe to run more than once.

create table if not exists public.dee_wa_chats (
  wa_id text primary key,                 -- the member's WhatsApp number, e.g. 2348031234567
  name text,
  paused_until timestamptz,               -- the bot stays quiet in this chat until then (a person is replying)
  last_in_at timestamptz,
  last_greet_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.dee_wa_chats enable row level security;

create table if not exists public.dee_wa_messages (
  id bigserial primary key,
  wa_id text not null,
  direction text not null check (direction in ('in', 'bot', 'echo')),   -- echo = you replied from your phone
  body text,
  wa_msg_id text unique,
  created_at timestamptz not null default now()
);
create index if not exists dee_wa_messages_chat on public.dee_wa_messages (wa_id, created_at desc);
alter table public.dee_wa_messages enable row level security;
drop policy if exists dee_wa_messages_staff_read on public.dee_wa_messages;
create policy dee_wa_messages_staff_read on public.dee_wa_messages for select to authenticated using (public.dee_can_manage_site());
drop policy if exists dee_wa_chats_staff_read on public.dee_wa_chats;
create policy dee_wa_chats_staff_read on public.dee_wa_chats for select to authenticated using (public.dee_can_manage_site());

alter table public.dee_spend_settings
  add column if not exists wa_bot_on boolean not null default true,           -- master switch for the WhatsApp menu bot
  add column if not exists wa_bot_month_cap int not null default 950;         -- bot replies a month; Meta's first 1,000 are free

-- what the bot may tell a member about their own account, found by their WhatsApp number.
-- Shares no bank details, email or PIN. Says nothing when the number matches no account or several.
create or replace function public.dee_wa_member_context(p_wa text)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_d text := right(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), 10); v_n int; v_uid uuid; v_name text; v_since timestamptz;
  v_earn bigint := 0; v_added bigint := 0; v_owed bigint := 0; v_bal bigint := 0; v_early int := 0; v_today int := 0; v_total bigint := 0; v_wd jsonb;
begin
  if length(v_d) < 10 then return jsonb_build_object('found', false); end if;
  select count(*) into v_n from public.dee_artist_accounts where right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_d;
  if v_n <> 1 then return jsonb_build_object('found', false, 'reason', case when v_n > 1 then 'several accounts use this number' else 'no Riseroom account has this phone number' end); end if;
  select auth_user_id, display_name, created_at into v_uid, v_name, v_since from public.dee_artist_accounts
   where right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_d;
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

select 'TURBO WhatsApp menu bot ready' as done;
