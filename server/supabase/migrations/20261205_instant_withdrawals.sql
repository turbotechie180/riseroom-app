-- Riseroom · 5 December 2026 · instant withdrawals
--   • ₦500 per withdrawal, ₦50 charge on each (member gets ₦450). No extra fee on Tuesday and Friday.
--   • Early withdrawal (other days): at most 3 a month, 50% fee + ₦50 charge (member gets ₦200).
--   • Paid instantly to the bank by dee-payout-send (Flutterwave Transfers, through Fixie).
--   • If an instant payment can't go (Flutterwave balance low, name check fails, new account, daily
--     budget reached...), it stays PENDING with the reason in the admin note. Retry from the admin side:
--        select dee_admin_payout_retry('<withdrawal id>');   or   select dee_admin_payout_retry_all();
-- Run AFTER deploying the dee-payout-send edge function.

alter table public.dee_spend_settings add column if not exists payout_auto boolean not null default false;
alter table public.dee_spend_settings add column if not exists payout_auto_daily_cap_kobo bigint not null default 2000000;  -- ₦20,000 a day in instant payouts
alter table public.dee_spend_settings add column if not exists payout_min_account_days integer not null default 7;         -- accounts younger than this go to review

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
  r record;
begin
  if v_me is null then
    raise exception 'Sign-in required.' using errcode = '42501';
  end if;

  if not public.dee_feature_on('withdrawals') then
    raise exception 'Withdrawal requests are paused right now.' using errcode = '22023';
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

  select * into v_s from public.dee_earning_settings where id = true;

  -- one withdrawal per Tuesday
  select coalesce(sum(amount_kobo), 0) into v_day_used
    from public.dee_earning_withdrawals
   where auth_user_id = v_me and created_at >= v_day_start
     and coalesce(status, '') not in ('rejected', 'failed', 'cancelled');
  if v_day_used > 0 and not public.dee__is_test_account(v_me) then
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
    if v_early_used >= 3 and not public.dee__is_test_account(v_me) then
      raise exception 'You have used your 3 early withdrawals this month. Withdraw free on Tuesday or Friday.' using errcode = '22023';
    end if;
    v_fee := (v_amount * 50) / 100;
  end if;
  v_fee := v_fee + 5000;   -- ₦50 charge on every withdrawal

  if v_max < v_req then
    raise exception 'You need ₦500 ready to withdraw. You have ₦% ready now.', greatest(v_max, 0) / 100 using errcode = '22023';
  end if;

  v_block := public.dee_withdrawal_block_reason(v_me, trim(p_bank_name), trim(p_account_name), p_account_number);
  if v_block is not null then
    insert into public.dee_withdrawal_blocked_attempts (auth_user_id, reason, bank_name, account_name, account_number)
    values (v_me, v_block, trim(p_bank_name), trim(p_account_name), p_account_number);
    perform public.dee_ceo_alert(
      'duplicate_withdrawal', 'Blocked duplicate withdrawal attempt',
      'An account tried to withdraw and was blocked. Reason: ' || v_block ||
      '. Account name: ' || trim(p_account_name) || ', bank: ' || trim(p_bank_name) || '. Review it in Fraud review.',
      'dupwd:' || v_me::text || ':' || extract(epoch from clock_timestamp())::bigint);
    return jsonb_build_object('success', false, 'blocked', true,
      'message', 'Withdrawals are not available on this account. Please contact DEE RECORDS support.');
  end if;

  -- Early withdrawal fee comes out of the same ₦500 first (oldest earnings), the rest is paid out
  if v_fee > 0 then
    perform public.dee__spend(v_me, case when v_early then 'early_withdrawal_fee' else 'withdrawal_fee' end, v_fee,
                              case when v_early then 'Early withdrawal fee (50% + ₦50)' else 'Withdrawal charge (₦50)' end,
                              'EWF-' || to_char(now() at time zone 'Africa/Lagos', 'YYYYMMDDHH24MISS'),
                              jsonb_build_object('withdrawal_total_kobo', v_amount), true);
    v_req := v_amount - v_fee;
  end if;

  insert into public.dee_earning_withdrawals (auth_user_id, amount_kobo, bank_name, account_name, account_number, release_at)
  values (v_me, v_req, trim(p_bank_name), trim(p_account_name), p_account_number, v_release)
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
    if coalesce((select payout_auto from public.dee_spend_settings where id = true), false) then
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
    'message', case when v_early then '₦' || (v_req / 100) || ' (after the 50% early fee and ₦50 charge) is being sent to your bank now. Most arrive within minutes.'
                    else '₦' || (v_req / 100) || ' (after the ₦50 charge) is being sent to your bank now. Most arrive within minutes.' end);
end;
$function$;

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
   where status = 'pending' and payment_reference is null and admin_note like 'Auto payout%';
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

select payout_auto, payout_auto_daily_cap_kobo / 100 as daily_budget_naira, payout_min_account_days from public.dee_spend_settings where id = true;
