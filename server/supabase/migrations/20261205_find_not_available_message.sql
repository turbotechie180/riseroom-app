-- Riseroom · find where "Withdrawals are not available on this account" still comes from. READ ONLY.
-- One table: send it back.
select p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as args,
       (select string_agg(t.tgname || ' on ' || c.relname || case when t.tgenabled = 'D' then ' (off)' else '' end, ', ')
          from pg_trigger t join pg_class c on c.oid = t.tgrelid
         where t.tgfoid = p.oid and not t.tgisinternal) as trigger,
       substr(p.prosrc, greatest(strpos(p.prosrc, 'not available on this account') - 600, 1), 900) as code_around_message
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and (p.prosrc ilike '%not available on this account%' or p.proname like 'dee_request_withdrawal%')
 order by 1;
