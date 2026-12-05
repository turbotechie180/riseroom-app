-- Riseroom: an artist can take their own song down at once.
-- The song leaves Listen & Earn and Discover immediately, and the ₦50-every-2-days fee stops,
-- because both only use songs whose status is live/approved.
--
-- BEFORE RUNNING: check the two names marked CHECK below match your database:
--   1. the table that holds artist songs (the app reads dee_artist_portal_submissions)
--   2. that your Listen & Earn list and the fee job skip songs with status 'taken_down'
-- Run in Supabase: SQL Editor -> paste -> Run.

create or replace function public.dee_song_takedown(p_song_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id    text;
  v_title text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;

  -- CHECK 1: song table and owner column
  update public.dee_artist_portal_submissions
     set status = 'taken_down'
   where id::text = p_song_id
     and auth_user_id = auth.uid()
     and coalesce(status, '') <> 'taken_down'
  returning id::text, song_title into v_id, v_title;

  if v_id is null then
    raise exception 'We couldn''t find that song on your account, or it is already taken down.';
  end if;

  -- CHECK 2: if Listen & Earn reads songs from another table (for example a releases table
  -- linked to the submission), switch them off there too, for example:
  -- update public.dee_community_songs set is_active = false where submission_id::text = p_song_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'title', v_title, 'taken_down_at', now());
end;
$$;

revoke all on function public.dee_song_takedown(text) from public;
grant execute on function public.dee_song_takedown(text) to authenticated;
