-- Riseroom · 5 December 2026 · Airtime and data: ₦50 to ₦100 per top-up
update public.dee_spend_settings
   set topup_min_kobo = 5000,     -- ₦50
       topup_max_kobo = 10000     -- ₦100
 where id = true;

select topup_enabled, topup_min_kobo / 100 as min_naira, topup_max_kobo / 100 as max_naira,
       topup_daily_kobo / 100 as daily_limit_naira
  from public.dee_spend_settings where id = true;

-- Server check: a top-up outside ₦50–₦100 is refused, whatever app version sends it
create or replace function public.dee_topup_amount_guard()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_amt bigint := nullif(to_jsonb(new) ->> 'amount_kobo', '')::bigint; v_min bigint; v_max bigint;
begin
  if v_amt is null then return new; end if;
  select topup_min_kobo, topup_max_kobo into v_min, v_max from public.dee_spend_settings where id = true;
  if v_amt < coalesce(v_min, 5000) or v_amt > coalesce(v_max, 10000) then
    raise exception 'Airtime and data are ₦% to ₦% per top-up.', coalesce(v_min, 5000) / 100, coalesce(v_max, 10000) / 100;
  end if;
  return new;
end $$;

drop trigger if exists dee_topup_amount_guard on public.dee_topups;
create trigger dee_topup_amount_guard before insert on public.dee_topups
  for each row execute function public.dee_topup_amount_guard();
