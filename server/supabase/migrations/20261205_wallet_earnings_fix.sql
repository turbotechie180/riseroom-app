-- Riseroom · 5 December 2026 · FIX: Earnings showed ₦0 in the Wallet
-- The "earnings can't pay for services" change also changed the number the Wallet uses to work out
-- earnings. Nothing was lost: this puts the Wallet maths back, keeps the rule, and makes the
-- "Pay from Added money" amount show Added money only.

-- Full balance (earnings + Added money − song fees owed), for showing in the Wallet
create or replace function public.dee__balance_total(p_user uuid)
returns bigint
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare v bigint := 0; v_c bigint := 0; v_added bigint := 0; v_owed bigint := 0;
begin
  select coalesce(sum(amount_kobo), 0) into v from public.dee_earning_ledger
   where auth_user_id = p_user and status = 'available';
  if to_regclass('public.dee_listener_ad_charges') is not null then
    execute 'select coalesce(sum(amount_kobo), 0) from public.dee_listener_ad_charges where auth_user_id = $1 and withdrawal_id is null'
      into v_c using p_user;
  end if;
  select coalesce(balance_kobo, 0) into v_added from public.dee_wallet_credits where auth_user_id = p_user;
  select coalesce(owed_kobo, 0) into v_owed from public.dee_wallet_debts where auth_user_id = p_user;
  return greatest(v - coalesce(v_c, 0), 0) + coalesce(v_added, 0) - coalesce(v_owed, 0);
end $function$;

CREATE OR REPLACE FUNCTION public.dee_balance_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_me uuid := auth.uid(); st public.dee_spend_settings%rowtype; v_used bigint; v_added bigint := 0; v_all bigint; v_owed bigint := 0;
begin
  if v_me is null then return '{}'::jsonb; end if;
  select * into st from public.dee_spend_settings where id = true;
  select coalesce(sum(amount_kobo), 0) into v_used from public.dee_topups
   where auth_user_id = v_me and status <> 'failed' and created_at >= public.dee__day_start(public.dee__lagos_day());
  select coalesce(balance_kobo, 0) into v_added from public.dee_wallet_credits where auth_user_id = v_me;
  v_added := coalesce(v_added, 0);
  select coalesce(owed_kobo, 0) into v_owed from public.dee_wallet_debts where auth_user_id = v_me;
  v_owed := coalesce(v_owed, 0);
  v_all := public.dee__balance_total(v_me);                      -- earnings + added - owed, can be below zero
  return jsonb_build_object(
    'spendable_kobo', greatest(v_added - v_owed, 0),           -- what can pay for services: Added money only
    'balance_kobo', v_all,
    'owed_kobo', v_owed,
    'added_kobo', v_added,
    'earn_kobo', greatest(v_all + v_owed - v_added, 0),
    'song_fee_kobo', st.song_fee_kobo, 'song_fee_days', st.song_fee_days,
    'fees_30d_kobo', (select coalesce(sum(amount_kobo), 0) from public.dee_song_fees where auth_user_id = v_me and created_at > now() - interval '30 days'),
    'ready_kobo', greatest(public.dee__spendable(v_me, true), 0),
    'request_kobo', st.request_kobo, 'shoutout_kobo', st.shoutout_kobo, 'shoutout_minutes', st.shoutout_minutes,
    'gift_fee_bps', st.gift_fee_bps, 'gift_daily_kobo', st.gift_daily_kobo, 'gift_hold_days', st.gift_hold_days,
    'gifted_today_kobo', (select coalesce(sum(amount_kobo), 0) from public.dee_gifts where from_user = v_me and status <> 'cancelled'
                            and created_at >= public.dee__day_start(public.dee__lagos_day())),
    'gifts_coming_kobo', (select coalesce(sum(artist_kobo), 0) from public.dee_gifts where to_user = v_me and status = 'held'),
    'topup_enabled', st.topup_enabled, 'topup_min_kobo', st.topup_min_kobo, 'topup_max_kobo', st.topup_max_kobo,
    'topup_daily_kobo', st.topup_daily_kobo, 'topup_left_kobo', greatest(st.topup_daily_kobo - v_used, 0),
    'topup_minutes', st.topup_minutes,
    'last_phone', (select phone from public.dee_topups where auth_user_id = v_me order by created_at desc limit 1),
    'last_network', (select network from public.dee_topups where auth_user_id = v_me order by created_at desc limit 1),
    'processing', '[]'::jsonb,
    'waiting', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select t.id, t.kind, t.network, t.phone, t.amount_kobo, t.created_at,
               t.created_at + make_interval(mins => st.topup_minutes) as expires_at
          from public.dee_topups t where t.auth_user_id = v_me and t.status = 'processing' order by t.created_at) x), '[]'::jsonb),
    'deposit_min_kobo', st.deposit_min_kobo, 'deposit_max_kobo', st.deposit_max_kobo,
    'withdraw_days', public.dee__withdraw_days_text(), 'withdraw_next', public.dee__next_withdraw_day(),
    'deposits', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select d.id, d.amount_kobo, d.status, d.created_at, d.paid_at from public.dee_wallet_deposits d
         where d.auth_user_id = v_me and (d.status <> 'pending' or (d.order_reference is not null and d.created_at > now() - interval '1 day'))
         order by d.created_at desc limit 10) x), '[]'::jsonb),
    'spends', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select s.id, s.purpose, s.title, s.amount_kobo, s.refunded_kobo, s.status, s.created_at,
               (select t.status from public.dee_topups t where t.spend_id = s.id limit 1) as topup_status,
               (select t.outcome from public.dee_topups t where t.spend_id = s.id limit 1) as topup_outcome
          from public.dee_balance_spends s where s.auth_user_id = v_me order by s.created_at desc limit 20) x), '[]'::jsonb),
    'gifts_in', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select g.amount_kobo, g.artist_kobo, g.status, g.release_at, g.created_at, public.dee__name(g.from_user) as from_name
          from public.dee_gifts g where g.to_user = v_me and g.status <> 'cancelled' order by g.created_at desc limit 10) x), '[]'::jsonb)
  );
end $function$;

select 'Wallet earnings fixed' as status;
