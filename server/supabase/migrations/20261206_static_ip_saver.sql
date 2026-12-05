-- TURBO Pay · make the static IP (Fixie, 500 requests a month) last.
-- 1) Flutterwave's bank list is saved here and refreshed once a week, not fetched on every payout.
-- 2) A bank account checked once is remembered, so a member's next withdrawals skip the check.
-- 3) Every request through the static IP is counted. Instant payouts and automatic airtime switch to
--    the manual queue before the monthly limit, so nothing fails: staff pay those from the Flutterwave dashboard.
-- 4) The 5-minute bank confirmation becomes a Flutterwave webhook; the hourly check is only a backup.
-- Safe to run more than once.

create table if not exists public.dee_flw_banks (
  code text primary key,
  name text not null,
  updated_at timestamptz not null default now()
);
alter table public.dee_flw_banks enable row level security;

create table if not exists public.dee_verified_bank_accounts (
  account_number text not null,
  bank_code text not null,
  account_name text not null,
  verified_at timestamptz not null default now(),
  primary key (account_number, bank_code)
);
alter table public.dee_verified_bank_accounts enable row level security;

create table if not exists public.dee_flw_calls (
  day date not null,
  kind text not null,
  n int not null default 0,
  primary key (day, kind)
);
alter table public.dee_flw_calls enable row level security;

alter table public.dee_spend_settings
  add column if not exists proxy_month_limit int not null default 480,    -- instant payouts stop here (Fixie free plan: 500)
  add column if not exists proxy_airtime_limit int not null default 300;  -- automatic airtime stops earlier, so withdrawals keep room

-- count one request through the static IP; returns this month's total (Lagos calendar month)
create or replace function public.dee__flw_call(p_kind text)
returns int language plpgsql security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_day date := (now() at time zone 'Africa/Lagos')::date; v_total int;
begin
  insert into public.dee_flw_calls (day, kind, n) values (v_day, coalesce(nullif(p_kind, ''), 'other'), 1)
  on conflict (day, kind) do update set n = public.dee_flw_calls.n + 1;
  select coalesce(sum(n), 0) into v_total from public.dee_flw_calls where day >= date_trunc('month', v_day)::date;
  return v_total;
end $$;

create or replace function public.dee_flw_month_used()
returns int language sql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
  select coalesce(sum(n), 0)::int from public.dee_flw_calls
   where day >= date_trunc('month', (now() at time zone 'Africa/Lagos'))::date;
$$;

revoke all on function public.dee__flw_call(text) from public, anon, authenticated;
revoke all on function public.dee_flw_month_used() from public, anon, authenticated;
grant execute on function public.dee__flw_call(text) to service_role;
grant execute on function public.dee_flw_month_used() to service_role;

-- staff: see this month's use (SQL editor or admin site)
create or replace function public.dee_flw_usage()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_m date := date_trunc('month', (now() at time zone 'Africa/Lagos'))::date; v jsonb;
begin
  if auth.uid() is not null and not public.dee_can_manage_site() then raise exception 'Staff only.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'used', coalesce(sum(n), 0),
    'payout_limit', (select proxy_month_limit from public.dee_spend_settings where id = true),
    'airtime_limit', (select proxy_airtime_limit from public.dee_spend_settings where id = true),
    'by_kind', coalesce(jsonb_object_agg(kind, total) filter (where kind is not null), '{}'::jsonb))
    into v
    from (select kind, sum(n) as total, sum(n) as n from public.dee_flw_calls where day >= v_m group by kind) x;
  return v;
end $$;
grant execute on function public.dee_flw_usage() to authenticated;

-- the bank confirmation check: hourly backup instead of every 5 minutes (the webhook does the real work)
do $$ begin perform cron.unschedule('riseroom-payout-confirm'); exception when others then null; end $$;
select cron.schedule('riseroom-payout-confirm', '17 * * * *', 'select public.dee_payout_confirm_run()');

select (select count(*) from public.dee_flw_banks) as banks_saved,
       public.dee_flw_usage() as this_month,
       'static IP saver ready' as done;
