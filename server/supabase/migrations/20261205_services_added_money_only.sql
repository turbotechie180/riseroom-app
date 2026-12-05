-- Riseroom · 5 December 2026 · paying for things inside Riseroom
--   • Earnings (what members earn) can NOT pay for services, promotions, gift cards or super likes.
--     Earnings are for withdrawing (and airtime, which already uses earnings only).
--   • Added money (money added with TURBO Pay, reward codes, the ₦500 credit) CAN pay for them.
-- Only the in-app "pay from balance" path changes. Withdrawals, airtime and the early-withdrawal fee
-- keep using earnings exactly as before (they call these with p_ready = true).

create or replace function public.dee__spendable(p_user uuid, p_ready boolean default false)
returns bigint
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare v bigint := 0; v_c bigint := 0; v_hold integer := 0; v_added bigint := 0; v_owed bigint := 0;
begin
  if coalesce(current_setting('dee.paying_debt', true), '') <> 'on' then
    select coalesce(owed_kobo, 0) into v_owed from public.dee_wallet_debts where auth_user_id = p_user;
  end if;
  if not p_ready then
    -- paying for something: Added money only
    select coalesce(balance_kobo, 0) into v_added from public.dee_wallet_credits where auth_user_id = p_user;
    return coalesce(v_added, 0) - coalesce(v_owed, 0);
  end if;
  -- earnings ready to use (airtime, withdrawal fee): unchanged
  begin select coalesce(hold_days, 0) into v_hold from public.dee_earning_settings where id = true;
  exception when others then v_hold := 1; end;
  select coalesce(sum(amount_kobo), 0) into v from public.dee_earning_ledger
   where auth_user_id = p_user and status = 'available'
     and created_at <= now() - make_interval(days => coalesce(v_hold, 0));
  if to_regclass('public.dee_listener_ad_charges') is not null then
    execute 'select coalesce(sum(amount_kobo), 0) from public.dee_listener_ad_charges where auth_user_id = $1 and withdrawal_id is null'
      into v_c using p_user;
  end if;
  return greatest(v - coalesce(v_c, 0), 0) - coalesce(v_owed, 0);
end $function$;

create or replace function public.dee__spend(p_user uuid, p_purpose text, p_amount bigint, p_title text, p_ref text, p_meta jsonb, p_ready boolean default false)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_have bigint; v_id uuid; v_need bigint; r record; v_hold integer := 0; v_status text;
        v_added bigint := 0; v_from_added bigint := 0;
begin
  if p_user is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nothing to pay.'; end if;
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  select account_status into v_status from public.dee_artist_accounts where auth_user_id = p_user limit 1;
  if v_status is not null and v_status <> 'active' then raise exception 'This account can''t use its balance right now.'; end if;
  v_have := public.dee__spendable(p_user, p_ready);
  if v_have < p_amount then
    if p_ready then
      raise exception 'You have % in earnings ready to use for this. It costs %. New earnings are ready 24 hours after you earn them.',
        public.dee__naira(greatest(v_have, 0)), public.dee__naira(p_amount);
    end if;
    raise exception 'You have % in Added money. This costs %. Earnings can''t pay for this: add money or pay with TURBO Pay.',
      public.dee__naira(greatest(v_have, 0)), public.dee__naira(p_amount);
  end if;

  if not p_ready then
    -- Added money only
    select balance_kobo into v_added from public.dee_wallet_credits where auth_user_id = p_user for update;
    if coalesce(v_added, 0) < p_amount then raise exception 'Your balance changed. Try again.'; end if;
    insert into public.dee_balance_spends (auth_user_id, purpose, title, ref, amount_kobo, meta)
    values (p_user, p_purpose, left(p_title, 160), left(p_ref, 120), p_amount,
            coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('added_kobo', p_amount))
    returning id into v_id;
    update public.dee_wallet_credits set balance_kobo = balance_kobo - p_amount, updated_at = now() where auth_user_id = p_user;
    return v_id;
  end if;

  -- Earnings ready to use (airtime, early-withdrawal fee): oldest first, as before
  insert into public.dee_balance_spends (auth_user_id, purpose, title, ref, amount_kobo, meta)
  values (p_user, p_purpose, left(p_title, 160), left(p_ref, 120), p_amount, coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('added_kobo', 0))
  returning id into v_id;
  begin select coalesce(hold_days, 0) into v_hold from public.dee_earning_settings where id = true;
  exception when others then v_hold := 1; end;
  v_need := p_amount;
  for r in select id, amount_kobo from public.dee_earning_ledger
            where auth_user_id = p_user and status = 'available'
              and created_at <= now() - make_interval(days => coalesce(v_hold, 0))
            order by created_at, id loop
    exit when v_need <= 0;
    if r.amount_kobo <= v_need then
      update public.dee_earning_ledger set status = 'spent', spend_id = v_id where id = r.id;
      v_need := v_need - r.amount_kobo;
    else
      insert into public.dee_earning_ledger (auth_user_id, kind, amount_kobo, release_at, status, created_at)
        select auth_user_id, kind, r.amount_kobo - v_need, release_at, 'available', created_at
          from public.dee_earning_ledger where id = r.id;
      update public.dee_earning_ledger set amount_kobo = v_need, status = 'spent', spend_id = v_id where id = r.id;
      v_need := 0;
    end if;
  end loop;
  if v_need > 0 then raise exception 'Your balance changed. Try again.'; end if;
  return v_id;
end $function$;

select 'Earnings: withdraw and airtime only · Added money: services, promotions, gift cards, super likes' as rule;
