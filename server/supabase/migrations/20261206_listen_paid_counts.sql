-- Riseroom · show each member which songs can still pay them.
-- A member is paid at most song_listener_paid_limit times per song (now 3). The app uses this to mark those
-- songs "Maxed" and move them to the end, so members don't play a song that can't pay them any more.
-- Safe to run more than once.

create or replace function public.dee_my_song_paid_counts()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); v_lim int; v_counts jsonb; v_today jsonb;
begin
  if v_me is null then return null; end if;
  select song_listener_paid_limit into v_lim from public.dee_earning_settings where id = true;
  select coalesce(jsonb_object_agg(song_id, n), '{}'::jsonb) into v_counts from (
    select e.song_id::text as song_id, count(*) as n
      from public.dee_earning_ledger l join public.dee_listen_events e on e.id = l.source_event_id
     where e.listener_id = v_me and l.kind = 'listener' and l.status <> 'reversed'
     group by e.song_id) x;
  select coalesce(jsonb_agg(song_id::text), '[]'::jsonb) into v_today from public.dee_listen_events
   where listener_id = v_me and listened_on = (now() at time zone 'Africa/Lagos')::date and counted;
  return jsonb_build_object('limit', coalesce(v_lim, 3), 'counts', v_counts, 'today', v_today);
end $$;
grant execute on function public.dee_my_song_paid_counts() to authenticated;

-- why the unpaid listens of the last 24 hours weren't paid (for you to see)
select coalesce(reason, 'no reason saved') as reason, count(*) as listens
  from public.dee_listen_events
 where created_at > now() - interval '24 hours' and not coalesce(counted, false)
 group by 1 order by 2 desc;
