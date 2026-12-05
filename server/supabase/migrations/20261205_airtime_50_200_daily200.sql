-- Riseroom · 5 December 2026 · Airtime: ₦50 to ₦200 per top-up, up to ₦200 a day per member
update public.dee_spend_settings
   set topup_min_kobo   = 5000,    -- ₦50
       topup_max_kobo   = 20000,   -- ₦200
       topup_daily_kobo = 20000    -- ₦200 a day in total
 where id = true;

-- Server check, whatever app version sends it: amount ₦50–₦200 and today's total at most ₦200.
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
  perform pg_advisory_xact_lock(hashtext('topup:' || new.auth_user_id::text));
  select coalesce(sum(amount_kobo), 0) into v_used from public.dee_topups
   where auth_user_id = new.auth_user_id and status <> 'failed'
     and created_at >= public.dee__day_start(public.dee__lagos_day());
  if v_used + coalesce(v_amt, 0) > v_day then
    raise exception 'You can get up to ₦% of airtime a day. You have ₦% left today.', v_day / 100, greatest(v_day - v_used, 0) / 100;
  end if;
  return new;
end $$;

drop trigger if exists dee_topup_amount_guard on public.dee_topups;
create trigger dee_topup_amount_guard before insert on public.dee_topups
  for each row execute function public.dee_topup_amount_guard();

select topup_min_kobo / 100 as min_naira, topup_max_kobo / 100 as max_naira, topup_daily_kobo / 100 as daily_naira
  from public.dee_spend_settings where id = true;
