-- Riseroom · 5 December 2026 · airtime only (no data). The server refuses data requests.
create or replace function public.dee_topup_kind_guard()
returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public', 'pg_temp' as $$
begin
  if coalesce(new.kind, 'airtime') <> 'airtime' then raise exception 'Only airtime is available right now.'; end if;
  return new;
end $$;
drop trigger if exists dee_topup_kind_guard on public.dee_topups;
create trigger dee_topup_kind_guard before insert on public.dee_topups for each row execute function public.dee_topup_kind_guard();
select 'airtime only' as status;
