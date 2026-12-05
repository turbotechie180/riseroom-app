-- Riseroom · 5 December 2026 · Airtime and data: ₦100 to ₦200 per top-up, 2 top-ups a day
update public.dee_spend_settings
   set topup_min_kobo   = 10000,   -- ₦100
       topup_max_kobo   = 20000,   -- ₦200
       topup_daily_kobo = 40000    -- ₦400 a day (2 × ₦200)
 where id = true;

-- Server check, whatever app version sends the request:
--   • amount must be ₦100–₦200
--   • at most 2 top-ups per person per day (Lagos time); failed ones don't count
create or replace function public.dee_topup_amount_guard()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_amt bigint := nullif(to_jsonb(new) ->> 'amount_kobo', '')::bigint; v_min bigint; v_max bigint; v_count int;
begin
  select topup_min_kobo, topup_max_kobo into v_min, v_max from public.dee_spend_settings where id = true;
  if v_amt is not null and (v_amt < coalesce(v_min, 10000) or v_amt > coalesce(v_max, 20000)) then
    raise exception 'Airtime and data are ₦% to ₦% per top-up.', coalesce(v_min, 10000) / 100, coalesce(v_max, 20000) / 100;
  end if;
  perform pg_advisory_xact_lock(hashtext('topup:' || new.auth_user_id::text));
  select count(*) into v_count from public.dee_topups
   where auth_user_id = new.auth_user_id and status <> 'failed'
     and created_at >= public.dee__day_start(public.dee__lagos_day());
  if v_count >= 2 then
    raise exception 'You can top up 2 times a day. Try again tomorrow.';
  end if;
  return new;
end $$;

drop trigger if exists dee_topup_amount_guard on public.dee_topups;
create trigger dee_topup_amount_guard before insert on public.dee_topups
  for each row execute function public.dee_topup_amount_guard();

select topup_enabled, topup_min_kobo / 100 as min_naira, topup_max_kobo / 100 as max_naira,
       topup_daily_kobo / 100 as daily_limit_naira, 2 as topups_per_day
  from public.dee_spend_settings where id = true;

-- 5 Dec update: airtime only. Data requests are refused by the server too.
create or replace function public.dee_topup_kind_guard()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public', 'pg_temp' as $$
begin
  if coalesce(new.kind, 'airtime') <> 'airtime' then raise exception 'Only airtime is available right now.'; end if;
  return new;
end $$;
drop trigger if exists dee_topup_kind_guard on public.dee_topups;
create trigger dee_topup_kind_guard before insert on public.dee_topups for each row execute function public.dee_topup_kind_guard();
