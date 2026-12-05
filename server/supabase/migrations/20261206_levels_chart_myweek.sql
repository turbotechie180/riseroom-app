-- Riseroom · listener levels and badges, the weekly Top 10, and "My week"
-- A listen = one 60-second listen recorded in dee_listen_events (paid or not).
-- Levels by all-time listens: Newbie 0-24, Scout 25-99, Tastemaker 100-299, Legend 300+.
-- Weeks start on Monday, Lagos time. Read-only: nothing here changes balances.

create or replace function public.dee__level(p_n bigint)
returns jsonb language sql immutable as $$
  select case
    when p_n >= 300 then jsonb_build_object('key','legend','name','Legend','min',300,'next_min',null,'next_name',null)
    when p_n >= 100 then jsonb_build_object('key','tastemaker','name','Tastemaker','min',100,'next_min',300,'next_name','Legend')
    when p_n >= 25  then jsonb_build_object('key','scout','name','Scout','min',25,'next_min',100,'next_name','Tastemaker')
    else                 jsonb_build_object('key','newbie','name','Newbie','min',0,'next_min',25,'next_name','Scout')
  end
$$;

create or replace function public.dee__week_start()
returns date language sql stable as $$
  select (date_trunc('week', (now() at time zone 'Africa/Lagos')))::date
$$;

-- current and best streak (consecutive Lagos days with at least one listen)
create or replace function public.dee__streaks(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_today date := (now() at time zone 'Africa/Lagos')::date; v_cur int := 0; v_best int := 0; v_run int := 0; v_prev date; d date;
begin
  for d in select distinct listened_on from public.dee_listen_events where listener_id = p_user and listened_on is not null order by 1 loop
    if v_prev is not null and d = v_prev + 1 then v_run := v_run + 1; else v_run := 1; end if;
    v_best := greatest(v_best, v_run); v_prev := d;
  end loop;
  if v_prev is not null and v_prev >= v_today - 1 then v_cur := v_run; end if;
  return jsonb_build_object('current', v_cur, 'best', v_best, 'listened_today', v_prev = v_today);
end $$;

create or replace function public.dee_my_level()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); v_total bigint; v_week bigint; v_rank bigint; v_ws date := public.dee__week_start();
begin
  if v_me is null then return null; end if;
  select count(*) into v_total from public.dee_listen_events where listener_id = v_me;
  select count(*) into v_week from public.dee_listen_events where listener_id = v_me and listened_on >= v_ws;
  if v_week > 0 then
    select count(*) + 1 into v_rank from (
      select listener_id from public.dee_listen_events where listened_on >= v_ws group by listener_id having count(*) > v_week) x;
  end if;
  return jsonb_build_object('total', v_total, 'week', v_week, 'week_rank', v_rank,
    'level', public.dee__level(v_total), 'streak', public.dee__streaks(v_me));
end $$;

-- level badges for many members at once (comments, profiles). Accepts account ids or user ids.
create or replace function public.dee_member_levels(p_ids text[])
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_out jsonb;
begin
  if auth.uid() is null or p_ids is null then return '{}'::jsonb; end if;
  select coalesce(jsonb_object_agg(x.key, public.dee__level(x.n) ->> 'key'), '{}'::jsonb) into v_out
    from (select i.key, (select count(*) from public.dee_listen_events e where e.listener_id = coalesce(a.auth_user_id, i.uid)) as n
            from (select k as key, case when k ~ '^[0-9a-f-]{36}$' then k::uuid end as uid from unnest(p_ids[1:100]) k) i
            left join public.dee_artist_accounts a on a.id = i.uid or a.auth_user_id = i.uid
           where i.uid is not null) x;
  return v_out;
exception when others then return '{}'::jsonb;
end $$;

-- the Riseroom Top 10 for this week, with last week's position
create or replace function public.dee_weekly_chart(p_limit int default 10)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_ws date := public.dee__week_start(); v_out jsonb;
begin
  if auth.uid() is null then return null; end if;
  with this_w as (
    select e.song_id, count(*) as streams, count(distinct e.listener_id) as listeners
      from public.dee_listen_events e where e.listened_on >= v_ws group by e.song_id),
  last_w as (
    select e.song_id, rank() over (order by count(*) desc, e.song_id) as rk
      from public.dee_listen_events e where e.listened_on >= v_ws - 7 and e.listened_on < v_ws group by e.song_id),
  ranked as (
    select t.*, s.song_title, s.artist_name, row_number() over (order by t.streams desc, t.listeners desc, s.song_title) as rk
      from this_w t join public.dee_artist_portal_submissions s on s.id = t.song_id
     where coalesce(s.community_public, false))
  select jsonb_build_object('week_start', v_ws, 'songs', coalesce(jsonb_agg(jsonb_build_object(
           'rank', r.rk, 'song_id', r.song_id, 'title', r.song_title, 'artist', r.artist_name,
           'streams', r.streams, 'listeners', r.listeners, 'last_rank', l.rk) order by r.rk), '[]'::jsonb))
    into v_out
    from ranked r left join last_w l on l.song_id = r.song_id
   where r.rk <= greatest(1, least(coalesce(p_limit, 10), 50));
  return v_out;
end $$;

-- "My week": what I played this week, for the share card
create or replace function public.dee_my_week()
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_me uuid := auth.uid(); v_ws date := public.dee__week_start(); v_top jsonb; v_lvl jsonb;
begin
  if v_me is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('title', x.song_title, 'artist', x.artist_name, 'plays', x.n) order by x.n desc, x.last_at desc), '[]'::jsonb)
    into v_top
    from (select s.song_title, s.artist_name, count(*) as n, max(e.created_at) as last_at
            from public.dee_listen_events e join public.dee_artist_portal_submissions s on s.id = e.song_id
           where e.listener_id = v_me and e.listened_on >= v_ws
           group by s.id, s.song_title, s.artist_name order by count(*) desc, max(e.created_at) desc limit 3) x;
  v_lvl := public.dee_my_level();
  return v_lvl || jsonb_build_object('top', v_top, 'week_start', v_ws);
end $$;

revoke all on function public.dee__streaks(uuid) from public, anon, authenticated;
grant execute on function public.dee_my_level() to authenticated;
grant execute on function public.dee_member_levels(text[]) to authenticated;
grant execute on function public.dee_weekly_chart(int) to authenticated;
grant execute on function public.dee_my_week() to authenticated;

create index if not exists dee_listen_events_listener_day on public.dee_listen_events (listener_id, listened_on);
create index if not exists dee_listen_events_day_song on public.dee_listen_events (listened_on, song_id);

select (select count(*) from public.dee_listen_events where listened_on >= public.dee__week_start()) as listens_this_week,
       'levels, chart and my week ready' as done;
