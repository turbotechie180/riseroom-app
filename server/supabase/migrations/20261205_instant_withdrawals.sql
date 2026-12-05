-- Riseroom · 5 December 2026 · instant withdrawals
--   • ₦500 per withdrawal. The ₦50 charge comes off when it is paid (member gets ₦450), as in the admin wallet.
--   • Early withdrawal (other days): at most 3 a month, 50% fee + ₦50 charge (member gets ₦200).
--   • Members confirm every withdrawal with a 4-digit PIN.
--   • Paid instantly to the bank by dee-payout-send (Flutterwave Transfers, through Fixie), new accounts too.
--   • Flagged members (select dee_admin_flag_payout('email', 'reason')) wait for staff review.
--   • If an instant payment can't go (Flutterwave balance low, name check fails, new account, daily
--     budget reached...), it stays PENDING with the reason in the admin note. Retry from the admin side:
--        select dee_admin_payout_retry('<withdrawal id>');   or   select dee_admin_payout_retry_all();
-- Run AFTER deploying the dee-payout-send edge function.

-- ---------- Withdrawal PIN ----------
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.dee_withdraw_pins (
  auth_user_id uuid primary key,
  pin_hash text not null,
  failed integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.dee_withdraw_pins enable row level security;   -- only the functions below can read it

create or replace function public.dee_withdraw_pin_status()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('has_pin', exists (select 1 from public.dee_withdraw_pins where auth_user_id = auth.uid()))
$$;
grant execute on function public.dee_withdraw_pin_status() to authenticated;

-- Create or change the PIN (changing needs the old PIN)
create or replace function public.dee_withdraw_pin_set(p_pin text, p_old text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_me uuid := auth.uid(); r public.dee_withdraw_pins%rowtype;
begin
  if v_me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then raise exception 'Your PIN must be 4 digits.' using errcode = '22023'; end if;
  if p_pin in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321') then
    raise exception 'Choose a PIN that is harder to guess.' using errcode = '22023';
  end if;
  select * into r from public.dee_withdraw_pins where auth_user_id = v_me for update;
  if found then
    if r.locked_until is not null and r.locked_until > now() then raise exception 'Too many wrong PINs. Try again in 30 minutes.' using errcode = '22023'; end if;
    if p_old is null or crypt(p_old, r.pin_hash) <> r.pin_hash then
      update public.dee_withdraw_pins set failed = failed + 1,
             locked_until = case when failed + 1 >= 5 then now() + interval '30 minutes' else null end
       where auth_user_id = v_me;
      return jsonb_build_object('ok', false, 'message', 'Your current PIN is wrong.');
    end if;
    update public.dee_withdraw_pins set pin_hash = crypt(p_pin, gen_salt('bf')), failed = 0, locked_until = null, updated_at = now() where auth_user_id = v_me;
  else
    insert into public.dee_withdraw_pins (auth_user_id, pin_hash) values (v_me, crypt(p_pin, gen_salt('bf')));
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.dee_withdraw_pin_set(text, text) to authenticated;

-- Staff: reset a member's PIN (they set a new one next time)
create or replace function public.dee_admin_reset_withdraw_pin(p_email text)
returns jsonb language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v_uid uuid;
begin
  if not public.dee_can_manage_site() then raise exception 'Staff only.' using errcode = '42501'; end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email));
  if v_uid is null then return jsonb_build_object('ok', false, 'message', 'No account with that email.'); end if;
  delete from public.dee_withdraw_pins where auth_user_id = v_uid;
  return jsonb_build_object('ok', true, 'message', 'PIN reset. They will set a new one when they next withdraw.');
end $$;

-- ---------- Flags: flagged members' withdrawals wait for staff review ----------
create table if not exists public.dee_payout_flags (
  auth_user_id uuid primary key,
  reason text,
  created_at timestamptz not null default now(),
  created_by text
);
alter table public.dee_payout_flags enable row level security;

create or replace function public.dee_admin_flag_payout(p_email text, p_reason text)
returns jsonb language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v_uid uuid;
begin
  if not public.dee_can_manage_site() then raise exception 'Staff only.' using errcode = '42501'; end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email));
  if v_uid is null then return jsonb_build_object('ok', false, 'message', 'No account with that email.'); end if;
  insert into public.dee_payout_flags (auth_user_id, reason, created_by) values (v_uid, left(p_reason, 200), auth.jwt() ->> 'email')
  on conflict (auth_user_id) do update set reason = excluded.reason, created_at = now(), created_by = excluded.created_by;
  return jsonb_build_object('ok', true, 'message', 'Flagged: their withdrawals now wait for your review.');
end $$;

create or replace function public.dee_admin_unflag_payout(p_email text)
returns jsonb language plpgsql security definer set search_path to 'public', 'auth' as $$
begin
  if not public.dee_can_manage_site() then raise exception 'Staff only.' using errcode = '42501'; end if;
  delete from public.dee_payout_flags f using auth.users u where u.id = f.auth_user_id and lower(u.email) = lower(trim(p_email));
  return jsonb_build_object('ok', true);
end $$;

alter table public.dee_spend_settings add column if not exists payout_auto boolean not null default false;
alter table public.dee_spend_settings add column if not exists payout_auto_daily_cap_kobo bigint not null default 2000000;  -- ₦20,000 a day in instant payouts
alter table public.dee_spend_settings add column if not exists payout_min_account_days integer not null default 0;         -- 0 = new accounts are paid instantly too
update public.dee_spend_settings set payout_min_account_days = 0 where id = true;

create or replace function public.dee_request_withdrawal(p_amount_kobo bigint, p_bank_name text, p_account_name text, p_account_number text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_me uuid := auth.uid();
  v_s public.dee_earning_settings%rowtype;
  v_amount bigint := 50000;                       -- every withdrawal is exactly ₦500
  v_lagos timestamp := now() at time zone 'Africa/Lagos';
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  v_day_used bigint;
  v_max bigint;
  v_req bigint;
  v_charges bigint;
  v_need bigint;
  v_block text;
  v_id uuid;
  v_release timestamptz := now();   -- paid instantly when it passes the checks
  v_early boolean := extract(isodow from (now() at time zone 'Africa/Lagos')) not in (2, 5);   -- free on Tuesday and Friday
  v_fee bigint := 0;
  v_early_used int := 0;
  v_apikey text; v_secret text;
  v_test boolean := false;
  v_hold_note text;
  r record;
begin
  if v_me is null then
    raise exception 'Sign-in required.' using errcode = '42501';
  end if;

  if not public.dee_feature_on('withdrawals') then
    raise exception 'Withdrawal requests are paused right now.' using errcode = '22023';
  end if;


  -- Withdrawal PIN (checked by dee_request_withdrawal_pin, which sets dee.pin_ok for this request)
  if coalesce(current_setting('dee.pin_ok', true), '') <> 'on' then
    if not exists (select 1 from public.dee_withdraw_pins where auth_user_id = v_me) then
      raise exception 'Set your TURBO Pay PIN first.' using errcode = '22023';
    end if;
    raise exception 'Enter your TURBO Pay PIN. If you don''t see the PIN box, refresh Riseroom.' using errcode = '22023';
  end if;

  if char_length(trim(coalesce(p_bank_name, ''))) < 2 then
    raise exception 'Enter your bank name.' using errcode = '22023';
  end if;
  if char_length(trim(coalesce(p_account_name, ''))) < 3 then
    raise exception 'Enter the account name exactly as it is on the bank account.' using errcode = '22023';
  end if;
  if coalesce(p_account_number, '') !~ '^[0-9]{10}$' then
    raise exception 'Enter a 10-digit account number.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_me::text));
  v_test := public.dee__is_test_account(v_me);     -- owner test account: no limits, no review

  select * into v_s from public.dee_earning_settings where id = true;

  -- one withdrawal per Tuesday
  select coalesce(sum(amount_kobo), 0) into v_day_used
    from public.dee_earning_withdrawals
   where auth_user_id = v_me and created_at >= v_day_start
     and coalesce(status, '') not in ('rejected', 'failed', 'cancelled');
  if v_day_used > 0 and not v_test then
    raise exception 'You have already withdrawn today. Try again tomorrow.' using errcode = '22023';
  end if;

  select coalesce(sum(amount_kobo), 0) into v_max
    from public.dee_earning_ledger
   where auth_user_id = v_me and status = 'available'
     and created_at <= now() - make_interval(days => v_s.hold_days);

  select coalesce(sum(c.amount_kobo), 0) into v_charges
    from public.dee_listener_ad_charges c
   where c.auth_user_id = v_me and c.withdrawal_id is null;

  v_max := v_max - v_charges;
  v_req := v_amount;
  if v_early then
    -- early withdrawal: at most 3 a month (Lagos), we keep 50%
    select count(*) into v_early_used from public.dee_balance_spends
     where auth_user_id = v_me and purpose = 'early_withdrawal_fee'
       and created_at >= date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
    if v_early_used >= 3 and not v_test then
      raise exception 'You have used your 3 early withdrawals this month. Withdraw free on Tuesday or Friday.' using errcode = '22023';
    end if;
    v_fee := (v_amount * 50) / 100;
  end if;

  if v_max < v_req then
    raise exception 'You need ₦500 ready to withdraw. You have ₦% ready now.', greatest(v_max, 0) / 100 using errcode = '22023';
  end if;

  if not v_test then
    v_block := public.dee_withdrawal_block_reason(v_me, trim(p_bank_name), trim(p_account_name), p_account_number);
  end if;
  if v_block is not null then
    -- Not refused any more: the request is made and waits in the admin wallet for review
    v_hold_note := 'Auto payout: held for review: ' || left(v_block, 200);
    insert into public.dee_withdrawal_blocked_attempts (auth_user_id, reason, bank_name, account_name, account_number)
    values (v_me, v_block, trim(p_bank_name), trim(p_account_name), p_account_number);
    perform public.dee_ceo_alert(
      'duplicate_withdrawal', 'Blocked duplicate withdrawal attempt',
      'An account tried to withdraw and was blocked. Reason: ' || v_block ||
      '. Account name: ' || trim(p_account_name) || ', bank: ' || trim(p_bank_name) || '. Review it in Fraud review.',
      'dupwd:' || v_me::text || ':' || extract(epoch from clock_timestamp())::bigint);
  end if;

  -- Early withdrawal fee comes out of the same ₦500 first (oldest earnings), the rest is paid out
  if v_fee > 0 then
    perform public.dee__spend(v_me, 'early_withdrawal_fee', v_fee, 'Early withdrawal fee (50%)',
                              'EWF-' || to_char(now() at time zone 'Africa/Lagos', 'YYYYMMDDHH24MISS'),
                              jsonb_build_object('withdrawal_total_kobo', v_amount), true);
    v_req := v_amount - v_fee;
  end if;

  insert into public.dee_earning_withdrawals (auth_user_id, amount_kobo, bank_name, account_name, account_number, release_at, admin_note)
  values (v_me, v_req, trim(p_bank_name), trim(p_account_name), p_account_number, v_release, v_hold_note)
  returning id into v_id;

  v_need := v_req + v_charges;
  for r in
    select id, amount_kobo from public.dee_earning_ledger
     where auth_user_id = v_me and status = 'available'
       and created_at <= now() - make_interval(days => v_s.hold_days)
     order by created_at, id
  loop
    exit when v_need <= 0;
    if r.amount_kobo <= v_need then
      update public.dee_earning_ledger set status = 'requested', withdrawal_id = v_id where id = r.id;
      v_need := v_need - r.amount_kobo;
    else
      insert into public.dee_earning_ledger (auth_user_id, kind, amount_kobo, release_at, status, created_at)
      select auth_user_id, kind, r.amount_kobo - v_need, release_at, 'available', created_at
        from public.dee_earning_ledger where id = r.id;
      update public.dee_earning_ledger set amount_kobo = v_need, status = 'requested', withdrawal_id = v_id where id = r.id;
      v_need := 0;
    end if;
  end loop;

  update public.dee_listener_ad_charges set withdrawal_id = v_id
   where auth_user_id = v_me and withdrawal_id is null;

  -- Instant payout (dee-payout-send). If it can't pay, the request simply stays pending for staff.
  begin
    if v_hold_note is null and coalesce((select payout_auto from public.dee_spend_settings where id = true), false) then
      select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
      select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
      perform net.http_post(
        url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/dee-payout-send',
        headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(v_apikey, ''), 'x-topup-worker-secret', coalesce(v_secret, '')),
        body := jsonb_build_object('id', v_id));
    end if;
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'request_id', v_id, 'amount_kobo', v_req, 'fee_kobo', v_fee, 'early', v_early, 'release_at', v_release,
    'held', v_hold_note is not null,
    'message', case when v_hold_note is not null then 'Your withdrawal of ₦' || (v_req / 100 - 50) || ' is being checked by Riseroom. It arrives within 24 hours.'
                    when v_early then '₦' || (v_req / 100 - 50) || ' (after the 50% early fee and ₦50 charge): TURBO Pay is sending it to your bank now. Most arrive within minutes.'
                    else '₦' || (v_req / 100 - 50) || ' (after the ₦50 charge): TURBO Pay is sending it to your bank now. Most arrive within minutes.' end);
end;
$function$;

-- The app calls this: checks the PIN, then makes the withdrawal request
create or replace function public.dee_request_withdrawal_pin(p_amount_kobo bigint, p_bank_name text, p_account_name text, p_account_number text, p_pin text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_me uuid := auth.uid(); r public.dee_withdraw_pins%rowtype;
begin
  if v_me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into r from public.dee_withdraw_pins where auth_user_id = v_me for update;
  if not found then raise exception 'Set your TURBO Pay PIN first.' using errcode = '22023'; end if;
  if r.locked_until is not null and r.locked_until > now() then
    raise exception 'Too many wrong PINs. Try again in 30 minutes.' using errcode = '22023';
  end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' or crypt(p_pin, r.pin_hash) <> r.pin_hash then
    update public.dee_withdraw_pins set failed = failed + 1,
           locked_until = case when failed + 1 >= 5 then now() + interval '30 minutes' else null end
     where auth_user_id = v_me;
    return jsonb_build_object('success', false, 'message',
      case when r.failed + 1 >= 5 then 'Too many wrong PINs. Try again in 30 minutes.'
           else 'Wrong PIN. ' || greatest(4 - r.failed, 0) || ' tries left.' end);
  end if;
  update public.dee_withdraw_pins set failed = 0, locked_until = null where auth_user_id = v_me;
  perform set_config('dee.pin_ok', 'on', true);
  return public.dee_request_withdrawal(p_amount_kobo, p_bank_name, p_account_name, p_account_number);
end $$;
grant execute on function public.dee_request_withdrawal_pin(bigint, text, text, text, text) to authenticated;

-- Staff: retry one waiting withdrawal (after topping up Flutterwave)
create or replace function public.dee_admin_payout_retry(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_apikey text; v_secret text; v_req bigint;
begin
  if not public.dee_can_manage_site() then raise exception 'Staff only.' using errcode = '42501'; end if;
  update public.dee_earning_withdrawals set admin_note = null
   where id = p_id and status = 'pending' and payment_reference is null;
  if not found then return jsonb_build_object('ok', false, 'message', 'Not pending, or already being paid.'); end if;
  select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
  select net.http_post(
    url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/dee-payout-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(v_apikey, ''), 'x-topup-worker-secret', coalesce(v_secret, '')),
    body := jsonb_build_object('id', p_id, 'force', true)) into v_req;
  return jsonb_build_object('ok', true, 'request_id', v_req, 'message', 'Sending now. Check the withdrawal in a few seconds.');
end $$;

-- Staff: retry every waiting withdrawal
create or replace function public.dee_admin_payout_retry_all()
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_apikey text; v_secret text; v_req bigint; v_n int;
begin
  if not public.dee_can_manage_site() then raise exception 'Staff only.' using errcode = '42501'; end if;
  update public.dee_earning_withdrawals set admin_note = null
   where status = 'pending' and payment_reference is null and admin_note like 'Auto payout%'
     and admin_note not like 'Auto payout: held%' and admin_note not like 'Auto payout: flagged%'
     and admin_note not like '%used by another member%';      -- review cases are retried one by one, after a check
  get diagnostics v_n = row_count;
  select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
  select net.http_post(
    url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/dee-payout-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(v_apikey, ''), 'x-topup-worker-secret', coalesce(v_secret, '')),
    body := jsonb_build_object('all', true, 'force', true)) into v_req;
  return jsonb_build_object('ok', true, 'retrying', v_n, 'request_id', v_req);
end $$;

update public.dee_spend_settings set payout_auto = true where id = true;

select payout_auto, payout_auto_daily_cap_kobo / 100 as daily_budget_naira, payout_min_account_days,
       (select count(*) from public.dee_withdraw_pins) as members_with_pin from public.dee_spend_settings where id = true;

-- the payout function checks the test account too
grant execute on function public.dee__is_test_account(uuid) to service_role;
