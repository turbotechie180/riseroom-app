-- Riseroom · show streams and views on every release page
-- Stream = a 60-second listen (dee_listen_events). View = someone opened the release page (once per person per day).
create table if not exists public.dee_song_views (
  song_id uuid not null,
  viewer_id uuid not null,
  viewed_on date not null default ((now() at time zone 'Africa/Lagos')::date),
  primary key (song_id, viewer_id, viewed_on)
);
alter table public.dee_song_views enable row level security;   -- only the functions below touch it

create or replace function public.dee_song_view(p_song uuid)
returns void language plpgsql security definer set search_path to 'pg_catalog', 'public', 'pg_temp' as $$
begin
  if auth.uid() is null or p_song is null then return; end if;
  insert into public.dee_song_views (song_id, viewer_id) values (p_song, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.dee_song_stats(p_song uuid)
returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public', 'pg_temp' as $$
  select jsonb_build_object(
    'streams',   (select count(*) from public.dee_listen_events where song_id = p_song),
    'listeners', (select count(distinct listener_id) from public.dee_listen_events where song_id = p_song),
    'views',     (select count(*) from public.dee_song_views where song_id = p_song));
$$;

revoke all on function public.dee_song_view(uuid) from public, anon;
revoke all on function public.dee_song_stats(uuid) from public, anon;
grant execute on function public.dee_song_view(uuid) to authenticated;
grant execute on function public.dee_song_stats(uuid) to authenticated;

select 'song streams and views ready' as done;
