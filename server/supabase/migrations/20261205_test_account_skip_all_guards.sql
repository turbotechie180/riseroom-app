-- Riseroom · test account (smartdee346@outlook.com) skips EVERY old withdrawal guard
-- Old checks on withdrawals ("under review", duplicate account, ...) run as triggers.
-- Each one that can refuse a withdrawal gets: WHEN (the account is not the test account).
-- Nothing changes for any other member. A copy of each original trigger is kept in
-- dee_disabled_triggers_backup.

grant execute on function public.dee__is_test_account(uuid) to authenticated, service_role;

create table if not exists public.dee_disabled_triggers_backup (
  id bigserial primary key,
  table_name text, trigger_name text, trigger_def text, function_def text,
  disabled_at timestamptz default now()
);

do $$
declare r record; v_def text; n int := 0;
begin
  for r in
    select t.tgname, c.relname, pg_get_triggerdef(t.oid) as tdef, p.oid as fn
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace s on s.oid = c.relnamespace
      join pg_proc p on p.oid = t.tgfoid
     where s.nspname = 'public'
       and c.relname = 'dee_earning_withdrawals'
       and not t.tgisinternal
       and t.tgenabled <> 'D'
       and (t.tgtype & 1) = 1                 -- for each row
       and (t.tgtype & 2) = 2                 -- before
       and p.prosrc ilike '%raise%'           -- can refuse
       and pg_get_triggerdef(t.oid) not ilike '% WHEN (%'
  loop
    insert into public.dee_disabled_triggers_backup (table_name, trigger_name, trigger_def, function_def)
    values ('public.' || r.relname, r.tgname, r.tdef, pg_get_functiondef(r.fn));
    v_def := replace(r.tdef, 'FOR EACH ROW', 'FOR EACH ROW WHEN (NOT public.dee__is_test_account(NEW.auth_user_id))');
    execute format('drop trigger %I on public.%I', r.tgname, r.relname);
    execute v_def;
    n := n + 1;
  end loop;
  raise notice 'Guards now skipped for the test account: %', n;
end $$;

-- Which guards now skip the test account
select t.tgname as guard, pg_get_triggerdef(t.oid) ilike '%dee__is_test_account%' as skips_test_account
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
 where c.relname = 'dee_earning_withdrawals' and not t.tgisinternal and t.tgenabled <> 'D'
 order by 1;
