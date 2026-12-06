-- TURBO · CEO digest email, every 3 hours from 7am to 10pm (Lagos): 7, 10, 13, 16, 19, 22.
-- One short, designed email with what happened since the last one and today so far:
-- paid listens, new members, paid orders, withdrawals, airtime, songs, likes, comments, tasks,
-- WhatsApp help desk and what needs your attention. The 7am email covers the night.
-- To change the address later:  update dee_spend_settings set ceo_digest_email = 'new@address';
-- To stop it:                   update dee_spend_settings set ceo_digest_on = false;
-- Safe to run more than once.

alter table public.dee_spend_settings
  add column if not exists ceo_digest_on boolean not null default true,
  add column if not exists ceo_digest_email text;
update public.dee_spend_settings set ceo_digest_email = 'hammedlee6@gmail.com' where id = true;

-- count rows in a table that may not exist, without ever failing
create or replace function public.dee__safe_count(p_sql text)
returns bigint language plpgsql stable security definer set search_path to 'pg_catalog','public','auth','pg_temp' as $$
declare v bigint;
begin
  execute p_sql into v;
  return coalesce(v, 0);
exception when others then return null;
end $$;
revoke all on function public.dee__safe_count(text) from public, anon, authenticated;

create or replace function public.dee_ceo_digest(p_hours int default 3)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','auth','pg_temp' as $$
declare
  v_now timestamptz := now();
  v_since timestamptz;
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
  v_lagos_hour int := extract(hour from now() at time zone 'Africa/Lagos')::int;
  s text; d text; c jsonb := '{}'::jsonb;
begin
  -- the first email of the morning covers the night (since 10pm)
  v_since := case when v_lagos_hour < 8 then v_day - interval '2 hours' else v_now - make_interval(hours => p_hours) end;
  s := quote_literal(v_since); d := quote_literal(v_day);

  c := jsonb_build_object(
    'listens',            jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_listen_events where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_listen_events where created_at >= ' || d)),
    'listeners_today',    public.dee__safe_count('select count(distinct listener_id) from public.dee_listen_events where created_at >= ' || d),
    'new_members',        jsonb_build_array(public.dee__safe_count('select count(*) from auth.users where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from auth.users where created_at >= ' || d)),
    'members_total',      public.dee__safe_count('select count(*) from auth.users where deleted_at is null'),
    'orders',             jsonb_build_array(public.dee__safe_count('select count(*) from public.service_orders where payment_status = ''paid'' and coalesce(paid_at, created_at) >= ' || s),
                                            public.dee__safe_count('select count(*) from public.service_orders where payment_status = ''paid'' and coalesce(paid_at, created_at) >= ' || d)),
    'orders_naira',       jsonb_build_array(public.dee__safe_count('select coalesce(sum(amount_kobo), 0) / 100 from public.service_orders where payment_status = ''paid'' and coalesce(paid_at, created_at) >= ' || s),
                                            public.dee__safe_count('select coalesce(sum(amount_kobo), 0) / 100 from public.service_orders where payment_status = ''paid'' and coalesce(paid_at, created_at) >= ' || d)),
    'withdrawals',        jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_earning_withdrawals where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_earning_withdrawals where created_at >= ' || d)),
    'withdrawals_naira',  jsonb_build_array(public.dee__safe_count('select coalesce(sum(amount_kobo), 0) / 100 from public.dee_earning_withdrawals where created_at >= ' || s),
                                            public.dee__safe_count('select coalesce(sum(amount_kobo), 0) / 100 from public.dee_earning_withdrawals where created_at >= ' || d)),
    'paid_out_today',     public.dee__safe_count('select coalesce(sum(greatest(amount_kobo / 100 - 50, 0)), 0) from public.dee_earning_withdrawals where status = ''paid'' and coalesce(reviewed_at, created_at) >= ' || d),
    'withdrawals_waiting',public.dee__safe_count('select count(*) from public.dee_earning_withdrawals where status = ''pending'''),
    'airtime',            jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_topups where status = ''sent'' and updated_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_topups where status = ''sent'' and updated_at >= ' || d)),
    'airtime_waiting',    public.dee__safe_count('select count(*) from public.dee_topups where status = ''processing'''),
    'songs',              jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_artist_portal_submissions where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_artist_portal_submissions where created_at >= ' || d)),
    'songs_to_review',    public.dee__safe_count('select count(*) from public.dee_artist_portal_submissions where status in (''submitted'', ''pending_review'', ''in_review'')'),
    'likes',              jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_song_likes where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_song_likes where created_at >= ' || d)),
    'comments',           jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_song_comments where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_song_comments where created_at >= ' || d)),
    'tasks',              jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_task_entries where created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_task_entries where created_at >= ' || d)),
    'tasks_to_review',    public.dee__safe_count('select count(*) from public.dee_task_entries where status in (''pending'', ''submitted'')'),
    'whatsapp',           jsonb_build_array(public.dee__safe_count('select count(*) from public.dee_wa_messages where direction = ''in'' and created_at >= ' || s),
                                            public.dee__safe_count('select count(*) from public.dee_wa_messages where direction = ''in'' and created_at >= ' || d)),
    'verified_numbers',   public.dee__safe_count('select count(*) from public.dee_phone_verifications'),
    'static_ip_used',     public.dee__safe_count('select public.dee_flw_month_used()'),
    'static_ip_limit',    public.dee__safe_count('select proxy_month_limit from public.dee_spend_settings where id = true'),
    'bot_replies_month',  public.dee__safe_count('select count(*) from public.dee_wa_messages where direction = ''bot'' and created_at >= date_trunc(''month'', now() at time zone ''Africa/Lagos'') at time zone ''Africa/Lagos''')
  );
  return jsonb_build_object(
    'since', to_char(v_since at time zone 'Africa/Lagos', 'HH24:MI'),
    'until', to_char(v_now at time zone 'Africa/Lagos', 'HH24:MI'),
    'date', to_char(v_now at time zone 'Africa/Lagos', 'Dy DD Mon YYYY'),
    'hour', v_lagos_hour,
    'numbers', c);
end $$;
revoke all on function public.dee_ceo_digest(int) from public, anon, authenticated;
grant execute on function public.dee_ceo_digest(int) to service_role;

-- let the backup copy (plain email) through the email filter, keeping every rule already there
do $$
declare v_def text;
begin
  select pg_get_functiondef('public.dee_email_allowed(text,text,jsonb)'::regprocedure) into v_def;
  if v_def is not null and position('ceo_digest' in v_def) = 0 then
    v_def := regexp_replace(v_def, '\nbegin\n', E'\nbegin\n  if coalesce(p_event, '''') = ''ceo_digest'' then return true; end if;\n');
    execute v_def;
  end if;
exception when others then raise notice 'email filter not changed: %', sqlerrm;
end $$;

-- every 3 hours from 7am to 10pm Lagos = 06:00 to 21:00 UTC
create or replace function public.dee_ceo_digest_run()
returns void language plpgsql security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_apikey text; v_secret text;
begin
  if not coalesce((select ceo_digest_on from public.dee_spend_settings where id = true), true) then return; end if;
  select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
  perform net.http_post(
    url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/turbo-ceo-digest',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(v_apikey, ''), 'x-topup-worker-secret', coalesce(v_secret, '')),
    body := jsonb_build_object('send', true));
end $$;
revoke all on function public.dee_ceo_digest_run() from public, anon, authenticated;

do $$ begin perform cron.unschedule('turbo-ceo-digest'); exception when others then null; end $$;
select cron.schedule('turbo-ceo-digest', '3 6,9,12,15,18,21 * * *', 'select public.dee_ceo_digest_run()');

select public.dee_ceo_digest(3) as preview_numbers, 'CEO digest ready' as done;
