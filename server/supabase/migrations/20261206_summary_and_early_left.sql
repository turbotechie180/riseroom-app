-- Riseroom · 1) My summary and the daily count read from the server, not just this phone.
--            2) How many early ("break") withdrawals a member has left this month.
-- Safe to run more than once.

create or replace function public.dee_my_level()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); v_total bigint; v_week bigint; v_rank bigint; v_ws date := public.dee__week_start();
  v_day date := (now() at time zone 'Africa/Lagos')::date; v_today bigint := 0; v_earned bigint := 0; v_week_k bigint := 0;
begin
  if v_me is null then return null; end if;
  select count(*) into v_total from public.dee_listen_events where listener_id = v_me;
  select count(*) into v_week from public.dee_listen_events where listener_id = v_me and listened_on >= v_ws;
  if v_week > 0 then
    select count(*) + 1 into v_rank from (
      select listener_id from public.dee_listen_events where listened_on >= v_ws group by listener_id having count(*) > v_week) x;
  end if;
  begin
    select count(*) into v_today from public.dee_listen_events
     where listener_id = v_me and listened_on = v_day and coalesce(counted, true);
  exception when others then v_today := null;
  end;
  begin
    select coalesce(sum(amount_kobo), 0),
           coalesce(sum(amount_kobo) filter (where (created_at at time zone 'Africa/Lagos')::date >= v_ws), 0)
      into v_earned, v_week_k
      from public.dee_earning_ledger
     where auth_user_id = v_me and kind = 'listener' and coalesce(status, '') <> 'cancelled';
  exception when others then v_earned := null; v_week_k := null;
  end;
  return jsonb_build_object('total', v_total, 'week', v_week, 'week_rank', v_rank, 'today', v_today,
    'earned_kobo', v_earned, 'week_kobo', v_week_k,
    'level', public.dee__level(v_total), 'streak', public.dee__streaks(v_me));
end $$;

grant execute on function public.dee_my_level() to authenticated;

-- early withdrawals left this month (same count the withdrawal check uses)
create or replace function public.dee_my_early_left()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); v_used int := 0;
begin
  if v_me is null then return null; end if;
  select count(*) into v_used from public.dee_balance_spends
   where auth_user_id = v_me and purpose = 'early_withdrawal_fee'
     and created_at >= date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  return jsonb_build_object('limit', 3, 'used', least(v_used, 3), 'left', greatest(3 - v_used, 0), 'pct', 50);
end $$;
grant execute on function public.dee_my_early_left() to authenticated;

select (select count(*) from public.dee_balance_spends where purpose = 'early_withdrawal_fee'
          and created_at >= date_trunc('month', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos') as early_withdrawals_this_month,
       'summary and early withdrawals ready' as done;
