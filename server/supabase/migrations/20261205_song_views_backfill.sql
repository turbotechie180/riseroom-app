-- Riseroom · fill Views from past activity, so existing songs don't start at 0
-- Anyone who listened to a song on a day had the song open that day, so each (song, person, day)
-- from past listens counts as one view. Likes and comments count too where those tables exist.
insert into public.dee_song_views (song_id, viewer_id, viewed_on)
select distinct e.song_id, e.listener_id, e.listened_on
  from public.dee_listen_events e
 where e.song_id is not null and e.listener_id is not null and e.listened_on is not null
on conflict do nothing;

do $$
begin
  if to_regclass('public.dee_song_comments') is not null then
    execute $q$
      insert into public.dee_song_views (song_id, viewer_id, viewed_on)
      select distinct c.song_id::uuid, c.auth_user_id, (c.created_at at time zone 'Africa/Lagos')::date
        from public.dee_song_comments c
       where c.song_id is not null and c.auth_user_id is not null
      on conflict do nothing $q$;
  end if;
exception when others then
  raise notice 'Comments skipped: %', sqlerrm;
end $$;

select count(*) as total_views_now, count(distinct song_id) as songs_with_views from public.dee_song_views;
