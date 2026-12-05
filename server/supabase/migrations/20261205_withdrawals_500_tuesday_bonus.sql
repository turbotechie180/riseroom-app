-- Riseroom money changes (5 Dec 2026)
--   1. Withdrawals: exactly ₦500 each, Tuesdays only (Lagos time), one per Tuesday, no fee.
--   2. Every existing member gets a ₦500 bonus they can withdraw (reduced from ₦1,000 on 5 Dec).
-- Supabase: SQL Editor -> paste all -> Run. Safe to run more than once.

-- ---------- 1. Settings ----------
update public.dee_earning_settings set min_withdraw_kobo = 50000 where id = true;

-- The Wallet shows these two: which day withdrawals open, and whether it is today.
create or replace function public.dee__withdraw_days_text()
returns text language sql stable as $$ select 'Tuesday'::text $$;

create or replace function public.dee__next_withdraw_day()
returns text language sql stable as $$
  select case when extract(isodow from (now() at time zone 'Africa/Lagos')) = 2 then 'today'
              else 'Tuesday' end
$$;

-- ---------- 2. Withdrawal request: ₦500, Tuesdays, once a day ----------
-- Same as your current function (checks, duplicate-account protection, ad charges,
-- oldest-earnings-first allocation, 24-hour hold), with the new amount and day rules.
-- Note: the old daily-cap bypass for the owner account is not included; with one ₦500
-- withdrawal a week it is no longer needed. Ask if you want it back.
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
  r record;
begin
  if v_me is null then
    raise exception 'Sign-in required.' using errcode = '42501';
  end if;

  if not public.dee_feature_on('withdrawals') then
    raise exception 'Withdrawal requests are paused right now.' using errcode = '22023';
  end if;

  if extract(isodow from v_lagos) <> 2 then
    raise exception 'Withdrawals open on Tuesdays (Lagos time). Come back on Tuesday.' using errcode = '22023';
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
    raise exception 'You have already withdrawn today. Your next withdrawal opens next Tuesday.' using errcode = '22023';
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

  return jsonb_build_object('success', true, 'request_id', v_id, 'amount_kobo', v_req, 'release_at', v_release);
end;
$function$;

-- ---------- 3. ₦500 bonus for every existing member ----------
-- Added as earnings (kind 'admin_credit'), dated past the hold period so it can be withdrawn
-- on the next Tuesday. Each member gets it once: running this again adds nothing.
insert into public.dee_earning_ledger (auth_user_id, kind, amount_kobo, status, release_at, created_at, source_event_id)
select a.auth_user_id, 'admin_credit', 50000, 'available', now(),
       now() - make_interval(days => coalesce((select hold_days from public.dee_earning_settings where id = true), 7) + 1),
       '5e1b0c00-0000-4000-8000-202612050001'::uuid
  from public.dee_artist_accounts a
 where a.auth_user_id is not null
   and a.created_at < now()
   and not exists (
     select 1 from public.dee_earning_ledger l
      where l.auth_user_id = a.auth_user_id
        and l.source_event_id = '5e1b0c00-0000-4000-8000-202612050001'::uuid);

-- How many members got it:
select count(*) as members_credited, sum(amount_kobo) / 100 as naira_total
  from public.dee_earning_ledger
 where source_event_id = '5e1b0c00-0000-4000-8000-202612050001'::uuid;
