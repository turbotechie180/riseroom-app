-- Riseroom: an artist takes their own song down at once.
-- Uses your existing switch (listen_removed) so the song leaves Listen & Earn and the ₦50 fee stops,
-- and marks it 'taken_down' so My music shows it clearly.
-- Supabase: SQL Editor -> paste -> Run. Safe to run again (it replaces the earlier version).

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

  update public.dee_artist_portal_submissions
     set listen_removed = true,
         status = 'taken_down',
         updated_at = now()
   where id::text = p_song_id
     and auth_user_id = auth.uid()
     and coalesce(status, '') <> 'taken_down'
  returning id::text, song_title into v_id, v_title;

  if v_id is null then
    raise exception 'We couldn''t find that song on your account, or it is already taken down.';
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'title', v_title, 'taken_down_at', now());
end;
$$;

revoke all on function public.dee_song_takedown(text) from public;
grant execute on function public.dee_song_takedown(text) to authenticated;
