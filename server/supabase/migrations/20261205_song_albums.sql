-- Riseroom · 5 December 2026 · album names for Listen & Earn, so an album's songs show together
create or replace function public.dee_song_albums()
returns table(song_id text, album_title text)
language sql
stable
security definer
set search_path to 'public'
as $$
  select s.id::text, nullif(trim(s.album_title), '')
    from public.dee_artist_portal_submissions s
   where coalesce(s.community_public, false)
     and nullif(trim(s.album_title), '') is not null
     and not coalesce(s.listen_removed, false);
$$;
grant execute on function public.dee_song_albums() to anon, authenticated;
select count(*) as songs_in_albums from public.dee_song_albums();
