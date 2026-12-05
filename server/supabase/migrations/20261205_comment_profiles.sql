-- Riseroom · 5 December 2026 · tap a commenter to open their profile
-- 1) dee_comment_authors: which member wrote each comment on a song (comment id → artist account id)
-- 2) dee_member_listened: songs a member listened to recently (shown on their profile)

create or replace function public.dee_comment_authors(p_song text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_col text; v_out jsonb;
begin
  -- the comments table names its author column differently in older versions; use the one that exists
  select c.column_name into v_col
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'dee_song_comments'
     and c.column_name in ('auth_user_id', 'user_id', 'author_id', 'author_user_id', 'listener_id', 'artist_id', 'author_artist_id')
   order by array_position(array['auth_user_id', 'user_id', 'author_id', 'author_user_id', 'listener_id', 'artist_id', 'author_artist_id']::text[], c.column_name::text)
   limit 1;
  if v_col is null then return '{}'::jsonb; end if;

  execute format(
    'select coalesce(jsonb_object_agg(c.id::text, a.id::text), ''{}''::jsonb)
       from public.dee_song_comments c
       join public.dee_artist_accounts a on (a.auth_user_id::text = c.%1$I::text or a.id::text = c.%1$I::text)
      where c.song_id::text = $1', v_col)
    into v_out using p_song;
  return coalesce(v_out, '{}'::jsonb);
exception when others then
  return '{}'::jsonb;
end $$;

create or replace function public.dee_member_listened(p_artist_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_uid uuid; v_out jsonb;
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  select auth_user_id into v_uid from public.dee_artist_accounts where id = p_artist_id;
  if v_uid is null then v_uid := p_artist_id; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.last_at desc), '[]'::jsonb) into v_out
    from (select s.id as song_id, s.song_title, s.artist_name, max(e.created_at) as last_at
            from public.dee_listen_events e
            join public.dee_artist_portal_submissions s on s.id = e.song_id
           where e.listener_id = v_uid and coalesce(s.community_public, false)
           group by s.id, s.song_title, s.artist_name
           order by max(e.created_at) desc
           limit 12) x;
  return v_out;
exception when others then
  return '[]'::jsonb;
end $$;

grant execute on function public.dee_comment_authors(text) to anon, authenticated;
grant execute on function public.dee_member_listened(uuid) to authenticated;

select 'ready' as status;
