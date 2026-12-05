-- Riseroom · 5 December 2026 · test account with no per-person limits
-- Test account: smartdee346@outlook.com (sign up in Riseroom with this email first).
-- What it skips: the airtime amount/daily limit, and the one-withdrawal-a-day rule.
-- What still applies (real money / safety): withdrawals are still reviewed by you, airtime is still
-- paid from Flutterwave and counts toward the 16-a-day automatic cap, earnings still can't buy services.
-- It also gets ₦10,000 test credit in Added money (can't be withdrawn) to try purchases.

create table if not exists public.dee_test_accounts (
  email text primary key,
  note text,
  created_at timestamptz not null default now()
);
alter table public.dee_test_accounts enable row level security;   -- nobody can read or change it from the app

insert into public.dee_test_accounts (email, note)
values ('smartdee346@outlook.com', 'Owner test account')
on conflict (email) do nothing;

create or replace function public.dee__is_test_account(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'auth'
as $$
  select exists (select 1 from auth.users u join public.dee_test_accounts t on lower(t.email) = lower(u.email)
                  where u.id = p_user)
$$;
revoke all on function public.dee__is_test_account(uuid) from public, anon, authenticated;

create or replace function public.dee_topup_amount_guard()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_amt bigint := nullif(to_jsonb(new) ->> 'amount_kobo', '')::bigint; v_min bigint; v_max bigint; v_day bigint; v_used bigint;
begin
  select topup_min_kobo, topup_max_kobo, topup_daily_kobo into v_min, v_max, v_day from public.dee_spend_settings where id = true;
  v_min := coalesce(v_min, 5000); v_max := coalesce(v_max, 20000); v_day := coalesce(v_day, 20000);
  if v_amt is not null and (v_amt < v_min or v_amt > v_max) then
    raise exception 'Airtime is ₦% to ₦% per top-up.', v_min / 100, v_max / 100;
  end if;
  if public.dee__is_test_account(new.auth_user_id) then return new; end if;   -- test account: no per-person limits
  perform pg_advisory_xact_lock(hashtext('topup:' || new.auth_user_id::text));
  select coalesce(sum(amount_kobo), 0) into v_used from public.dee_topups
   where auth_user_id = new.auth_user_id and status <> 'failed'
     and created_at >= public.dee__day_start(public.dee__lagos_day());
  if v_used + coalesce(v_amt, 0) > v_day then
    raise exception 'You can get up to ₦% of airtime a day. You have ₦% left today.', v_day / 100, greatest(v_day - v_used, 0) / 100;
  end if;
  return new;
end $$;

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

-- ₦10,000 test credit (Added money), once
insert into public.dee_wallet_credits (auth_user_id, balance_kobo)
select u.id, 1000000 from auth.users u
 where lower(u.email) = 'smartdee346@outlook.com'
   and not exists (select 1 from public.dee_test_accounts t where t.email = 'smartdee346@outlook.com' and t.note like '%credited%')
on conflict (auth_user_id) do update set balance_kobo = public.dee_wallet_credits.balance_kobo + excluded.balance_kobo, updated_at = now();
update public.dee_test_accounts set note = 'Owner test account · ₦10,000 test credit credited' where email = 'smartdee346@outlook.com' and note not like '%credited%';

select u.email, (u.id is not null) as account_found, public.dee__is_test_account(u.id) as is_test,
       (select balance_kobo / 100 from public.dee_wallet_credits c where c.auth_user_id = u.id) as added_money_naira
  from auth.users u where lower(u.email) = 'smartdee346@outlook.com';
