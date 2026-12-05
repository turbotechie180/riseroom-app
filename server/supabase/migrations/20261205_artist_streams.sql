-- Riseroom · 5 December 2026 · total streams for artists (My summary › Artist)
-- A stream = every 60-second listen recorded for the artist's song, paid or not.
create or replace function public.dee_my_song_streams()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_me uuid := auth.uid(); v_songs jsonb; v_total bigint; v_paid bigint; v_listeners bigint; v_today bigint;
begin
  if v_me is null then raise exception 'Sign-in required.' using errcode = '42501'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('song_id', x.song_id, 'streams', x.streams, 'paid', x.paid, 'listeners', x.listeners)), '[]'::jsonb)
    into v_songs
    from (select e.song_id, count(*) as streams, count(*) filter (where e.counted) as paid, count(distinct e.listener_id) as listeners
            from public.dee_listen_events e
            join public.dee_artist_portal_submissions s on s.id = e.song_id
           where s.auth_user_id = v_me
           group by e.song_id) x;

  select count(*), count(*) filter (where e.counted), count(distinct e.listener_id),
         count(*) filter (where e.listened_on = (now() at time zone 'Africa/Lagos')::date)
    into v_total, v_paid, v_listeners, v_today
    from public.dee_listen_events e
    join public.dee_artist_portal_submissions s on s.id = e.song_id
   where s.auth_user_id = v_me;

  return jsonb_build_object('total_streams', coalesce(v_total, 0), 'paid_streams', coalesce(v_paid, 0),
                            'listeners', coalesce(v_listeners, 0), 'today', coalesce(v_today, 0), 'songs', v_songs);
end $$;

grant execute on function public.dee_my_song_streams() to authenticated;

select 'ready' as status;
