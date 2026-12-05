-- Riseroom · 5 December 2026 · withdrawal fixes
--  • Test account (smartdee346@outlook.com): no limits, no duplicate-account block, no review.
--  • Members caught by the duplicate-account check are no longer refused: the request is made and
--    waits in the admin wallet ("Why it's waiting: held for review…") until staff check it and tap Retry.
--  • Messages say Riseroom, not DEE RECORDS.
--  • "Retry all" never sends review cases; those are retried one by one.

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

select 'withdrawal fix applied' as done, public.dee__is_test_account((select id from auth.users where lower(email) = 'smartdee346@outlook.com')) as test_account_ok;
