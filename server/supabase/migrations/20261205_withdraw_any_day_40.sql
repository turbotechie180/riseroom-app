-- Riseroom · 5 December 2026 · withdrawals any day
--   • ₦500 per withdrawal, one a day.
--   • Free on Tuesday and Friday (Lagos time).
--   • Any other day: early withdrawal, we keep 40% (₦200), the member gets ₦300.
--   • Every withdrawal is reviewed and paid within 24 hours.

create or replace function public.dee__withdraw_days_text()
returns text language sql stable as $$ select 'Tuesday and Friday'::text $$;

create or replace function public.dee__next_withdraw_day()
returns text language sql stable as $$
  select case extract(isodow from (now() at time zone 'Africa/Lagos'))::int
           when 2 then 'today' when 5 then 'today'
           when 1 then 'Tuesday' when 3 then 'Friday' when 4 then 'Friday'
           else 'Tuesday' end
$$;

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
  v_release timestamptz := now() + interval '24 hours';
  v_early boolean := extract(isodow from (now() at time zone 'Africa/Lagos')) not in (2, 5);   -- free on Tuesday and Friday
  v_fee bigint := 0;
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
  if v_day_used > 0 then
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
  if v_early then v_fee := (v_amount * 40) / 100; end if;   -- early withdrawal: we keep 40%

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
    perform public.dee__spend(v_me, 'early_withdrawal_fee', v_fee, 'Early withdrawal fee (40%)',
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

  return jsonb_build_object('success', true, 'request_id', v_id, 'amount_kobo', v_req, 'fee_kobo', v_fee, 'early', v_early, 'release_at', v_release,
    'message', case when v_early then '₦' || (v_req / 100) || ' (after the 40% early fee) goes to your bank within 24 hours, after review.'
                    else '₦' || (v_req / 100) || ' goes to your bank within 24 hours, after review.' end);
end;
$function$;

select public.dee__withdraw_days_text() as free_days, public.dee__next_withdraw_day() as next_free_day;
