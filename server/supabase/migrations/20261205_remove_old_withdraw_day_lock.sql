-- Riseroom · 5 December 2026 · remove the old "Withdrawals are open on Tuesday and Friday" lock
-- An old database trigger still refuses withdrawals on other days, so early ("break")
-- withdrawals (50% + ₦50, up to 3 a month) never got through.
-- This switches that old trigger OFF (it is not deleted, so it can be switched back on).
-- The day rules now live in dee_request_withdrawal: free on Tuesday and Friday, early on other days.

create table if not exists public.dee_disabled_triggers_backup (
  id bigserial primary key,
  table_name text, trigger_name text, trigger_def text, function_def text,
  disabled_at timestamptz default now()
);
alter table public.dee_disabled_triggers_backup enable row level security;

do $$
declare r record; n int := 0;
begin
  for r in
    select t.tgname, c.oid as rel, n2.nspname || '.' || c.relname as tbl, p.oid as fn,
           pg_get_triggerdef(t.oid) as tdef
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n2 on n2.oid = c.relnamespace
      join pg_proc p on p.oid = t.tgfoid
     where not t.tgisinternal
       and t.tgenabled <> 'D'
       and (p.prosrc ilike '%Withdrawals are open on%' or p.prosrc ilike '%next one is%')
  loop
    insert into public.dee_disabled_triggers_backup (table_name, trigger_name, trigger_def, function_def)
    values (r.tbl, r.tgname, r.tdef, pg_get_functiondef(r.fn));
    execute format('alter table %s disable trigger %I', r.tbl, r.tgname);
    n := n + 1;
  end loop;
  raise notice 'Old day-lock triggers switched off: %', n;
end $$;

-- Anything else that still has the old message (should be empty, or only old helper functions)
select p.proname as function_still_having_old_message
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
 where s.nspname = 'public' and p.prosrc ilike '%Withdrawals are open on%';

select table_name, trigger_name, disabled_at from public.dee_disabled_triggers_backup order by id desc limit 5;
