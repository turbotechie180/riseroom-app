-- Riseroom: automatic Song of the day + daily ₦50 reward codes
--   * Every day (Lagos time) the Song of the day is picked by itself: yesterday's most-listened
--     approved song (paid listens). If nobody listened yesterday, a random approved song.
--   * The artist of the Song of the day gets a ₦50 reward code that day.
--   * The top listener of yesterday gets a ₦50 reward code.
--   * A code is redeemed in Wallet: ₦50 goes to "Added money" (spend on super likes, gifts,
--     promotions; can't be withdrawn). Only the winner can redeem their own code.
-- No scheduler needed: the first person to open Riseroom each day triggers the pick (safe to run
-- many times). Supabase: SQL Editor -> paste all -> Run.

-- ---------- Reward codes ----------
create table if not exists public.dee_reward_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  auth_user_id uuid not null,
  amount_kobo bigint not null check (amount_kobo > 0),
  reason text not null check (reason in ('song_of_day', 'listener_of_day', 'admin')),
  day date not null,
  song_id uuid,
  status text not null default 'unused' check (status in ('unused', 'used', 'expired')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create unique index if not exists dee_reward_codes_one_per_day on public.dee_reward_codes (reason, day) where reason <> 'admin';
create index if not exists dee_reward_codes_user on public.dee_reward_codes (auth_user_id, created_at desc);
alter table public.dee_reward_codes enable row level security;   -- read only through the functions below

create or replace function public.dee__reward_code()
returns text language sql volatile as $$
  select 'RR-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4))
$$;

-- ---------- Daily pick + awards (idempotent) ----------
create or replace function public.dee__daily_awards()
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_yday  date := v_today - 1;
  v_song uuid; v_owner uuid; v_title text; v_listener uuid; v_amount bigint := 5000; v_code text;
begin
  perform pg_advisory_xact_lock(hashtext('dee_daily_awards:' || v_today::text));

  -- 1. Song of the day (only if none chosen yet for today)
  if not exists (select 1 from public.dee_song_of_day where day = v_today) then
    select e.song_id into v_song
      from public.dee_listen_events e
      join public.dee_artist_portal_submissions s on s.id = e.song_id
     where e.listened_on = v_yday and e.counted and s.community_public and not coalesce(s.listen_removed, false)
       and e.song_id not in (select song_id from public.dee_song_of_day where day = v_yday)   -- no repeat two days running
     group by e.song_id
     order by count(*) desc, min(e.song_id::text)
     limit 1;
    if v_song is null then
      select s.id into v_song from public.dee_artist_portal_submissions s
       where s.community_public and not coalesce(s.listen_removed, false)
       order by random() limit 1;
    end if;
    if v_song is not null then
      insert into public.dee_song_of_day (day, song_id) values (v_today, v_song);
    end if;
  end if;

  -- 2. ₦50 code for the artist of today's Song of the day
  select d.song_id, s.auth_user_id, s.song_title into v_song, v_owner, v_title
    from public.dee_song_of_day d join public.dee_artist_portal_submissions s on s.id = d.song_id
   where d.day = v_today limit 1;
  if v_owner is not null and not exists (select 1 from public.dee_reward_codes where reason = 'song_of_day' and day = v_today) then
    v_code := public.dee__reward_code();
    insert into public.dee_reward_codes (code, auth_user_id, amount_kobo, reason, day, song_id)
    values (v_code, v_owner, v_amount, 'song_of_day', v_today, v_song);
    insert into public.dee_artist_notifications (auth_user_id, title, message)
    values (v_owner, '★ "' || left(coalesce(v_title, 'Your song'), 50) || '" is Song of the day!',
            'You won a ₦50 reward code: ' || v_code || '. Redeem it in Wallet.');
  end if;

  -- 3. ₦50 code for yesterday's top listener
  if not exists (select 1 from public.dee_reward_codes where reason = 'listener_of_day' and day = v_yday) then
    select e.listener_id into v_listener
      from public.dee_listen_events e
     where e.listened_on = v_yday and e.counted
     group by e.listener_id
     order by count(*) desc, min(e.created_at) nulls last, e.listener_id
     limit 1;
    if v_listener is not null then
      v_code := public.dee__reward_code();
      insert into public.dee_reward_codes (code, auth_user_id, amount_kobo, reason, day)
      values (v_code, v_listener, v_amount, 'listener_of_day', v_yday);
      insert into public.dee_artist_notifications (auth_user_id, title, message)
      values (v_listener, '♛ You were yesterday''s top listener!',
              'You won a ₦50 reward code: ' || v_code || '. Redeem it in Wallet.');
    end if;
  end if;
end;
$$;

-- ---------- Song of the day (now picks itself) ----------
create or replace function public.dee_song_of_the_day()
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
begin
  begin perform public.dee__daily_awards(); exception when others then null; end;
  return coalesce((select jsonb_build_object('song_id', s.id, 'song_title', s.song_title, 'artist_name', s.artist_name,
                          'multiplier', coalesce((select song_of_day_multiplier from public.dee_earning_settings where id = true), 2))
                     from public.dee_song_of_day d join public.dee_artist_portal_submissions s on s.id = d.song_id
                    where d.day = (now() at time zone 'Africa/Lagos')::date and s.community_public
                    limit 1), '{}'::jsonb);
end;
$$;

-- ---------- My rewards (Wallet + pop-up) ----------
create or replace function public.dee_reward_summary()
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then return '{}'::jsonb; end if;
  begin perform public.dee__daily_awards(); exception when others then null; end;
  return jsonb_build_object(
    'credit_kobo', coalesce((select balance_kobo from public.dee_wallet_credits where auth_user_id = v_me), 0),
    'codes', coalesce((select jsonb_agg(to_jsonb(x)) from (
       select code, amount_kobo, reason, day, status, created_at
         from public.dee_reward_codes where auth_user_id = v_me
        order by created_at desc limit 20) x), '[]'::jsonb));
end;
$$;

-- ---------- Redeem a code ----------
create or replace function public.dee_reward_redeem(p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_me uuid := auth.uid(); r public.dee_reward_codes%rowtype;
begin
  if v_me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into r from public.dee_reward_codes where code = upper(trim(coalesce(p_code, ''))) for update;
  if r.id is null then raise exception 'That code doesn''t exist. Check it and try again.'; end if;
  if r.auth_user_id <> v_me then raise exception 'This code belongs to another member.'; end if;
  if r.status <> 'unused' then raise exception 'This code has already been used.'; end if;

  update public.dee_reward_codes set status = 'used', used_at = now() where id = r.id;
  insert into public.dee_wallet_credits (auth_user_id, balance_kobo) values (v_me, r.amount_kobo)
  on conflict (auth_user_id) do update set balance_kobo = public.dee_wallet_credits.balance_kobo + excluded.balance_kobo;

  return jsonb_build_object('ok', true, 'amount_kobo', r.amount_kobo);
end;
$$;

revoke all on function public.dee__daily_awards() from public;
grant execute on function public.dee_song_of_the_day() to authenticated, anon;
grant execute on function public.dee_reward_summary() to authenticated;
grant execute on function public.dee_reward_redeem(text) to authenticated;

-- Pick today's Song of the day now and show it:
select public.dee_song_of_the_day();
