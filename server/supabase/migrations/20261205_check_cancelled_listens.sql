-- Riseroom · find what is cancelling listen earnings. READ ONLY: changes nothing.
-- Run it and send back all three result tables.

-- 1) Database functions that can cancel earnings
select p.proname as function_name,
       (select string_agg(distinct t.tgname || ' on ' || c.relname, ', ')
          from pg_trigger t join pg_class c on c.oid = t.tgrelid
         where t.tgfoid = p.oid and not t.tgisinternal) as used_by_trigger
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.prosrc ilike '%reversed%'
   and p.prosrc ilike '%dee_earning_ledger%'
 order by 1;

-- 2) Cancelled listen earnings, last 7 days: done in big batches (a script) or one by one (automatic)?
select xmin::text as batch, count(*) as rows, sum(amount_kobo) / 100.0 as naira,
       count(distinct auth_user_id) as members,
       min(created_at) as first_earned, max(created_at) as last_earned
  from public.dee_earning_ledger
 where kind = 'listener' and status = 'reversed' and created_at > now() - interval '7 days'
 group by xmin::text
 order by rows desc
 limit 15;

-- 3) Per day
select (created_at at time zone 'Africa/Lagos')::date as day, count(*) as cancelled, sum(amount_kobo) / 100.0 as naira,
       count(distinct auth_user_id) as members
  from public.dee_earning_ledger
 where kind = 'listener' and status = 'reversed' and created_at > now() - interval '7 days'
 group by 1 order by 1;
