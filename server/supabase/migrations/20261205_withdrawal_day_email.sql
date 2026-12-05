-- Riseroom · 5 December 2026 · "It's withdrawal day" email
-- Every Tuesday and Friday morning (Lagos time) every member gets one email:
-- free withdrawal day, only the ₦50 charge, paid instantly by TURBO Pay.
-- Sent in batches (200 every 15 minutes from 7am) so the email service is never flooded.
-- Each member gets it once per withdrawal day. Unsubscribed people and staff are skipped.
-- Safe to run more than once.

create extension if not exists pg_cron;

-- 1) Let this email through the email filter
create or replace function public.dee_email_allowed(p_event text, p_subject text, p_payload jsonb)
returns boolean
language plpgsql
immutable
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare
  e text := coalesce(p_event, '');
  s text := coalesce(p_subject, '');
begin
  if e = 'artist_account_welcome' then return true; end if;
  if e = 'payment_verified_admin' then return true; end if;
  if e = 'riseroom_gift_card' then return true; end if;
  if e in ('artist_withdrawal_sent', 'artist_withdrawal_rejected') then return true; end if;
  if e = 'riseroom_withdrawal_day' then return true; end if;

  if e = 'payment_verified_customer' then
    return s not like 'Your Riseroom receipt:%';
  end if;

  if e in ('artist_submission_approved', 'artist_submission_changes_requested',
           'artist_submission_not_approved', 'artist_submission_rejected') then
    if s like '🏆%' or s like '🔥%' or s like '🎧%'
       or s like '%is now in Listen & Earn%' or s like '%uploaded your song%' then
      return false;
    end if;
    return true;
  end if;

  if e = 'ceo_alert' and s like 'A wallet payment could not be added%' then return true; end if;

  return false;
end $$;

-- 2) Settings
alter table public.dee_spend_settings add column if not exists wday_email_on boolean default true;
alter table public.dee_spend_settings add column if not exists wday_email_batch int default 200;

create index if not exists dee_email_notifications_dedupe
  on public.dee_email_notifications ((payload ->> 'dedupe_key'));

-- 3) The email itself
create or replace function public.dee__withdrawal_day_payload(p_day text)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'title', 'It''s withdrawal day 💸',
    'heading', 'Today is free withdrawal day',
    'status', 'Withdrawal day',
    'message',
      'Today is a free withdrawal day on Riseroom. Withdraw your earnings from ₦500 and only the ₦50 charge applies, '
      || 'so ₦500 sends ₦450 to your bank. TURBO Pay sends it instantly, usually within minutes. '
      || 'Open Riseroom, go to Wallet and tap Withdraw. Free withdrawal days are every Tuesday and Friday.',
    'button_text', 'Withdraw now',
    'link', 'https://riseroom.com.ng/app/#wallet',
    'brand', 'riseroom',
    'dedupe_key', 'wday:' || p_day)
$$;

-- 4) Queue the next batch (runs every 15 minutes on Tuesday and Friday mornings)
create or replace function public.dee_withdrawal_day_email_run()
returns int
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_dow int := extract(isodow from (now() at time zone 'Africa/Lagos'))::int;
  v_on boolean; v_batch int; v_n int := 0; v_key text; v_payload jsonb; r record;
  v_has_subs boolean := to_regclass('public.newsletter_subscribers') is not null;
  v_has_staff boolean := to_regclass('public.admin_users') is not null;
begin
  if v_dow not in (2, 5) then return 0; end if;               -- Tuesday and Friday only
  select coalesce(wday_email_on, true), greatest(coalesce(wday_email_batch, 200), 1)
    into v_on, v_batch from public.dee_spend_settings limit 1;
  if v_on is false then return 0; end if;
  v_batch := coalesce(v_batch, 200);

  v_key := 'wday:' || v_today::text;
  v_payload := public.dee__withdrawal_day_payload(v_today::text);

  for r in
    select u.email
      from auth.users u
     where u.email is not null
       and u.email_confirmed_at is not null
       and u.deleted_at is null
       and (u.banned_until is null or u.banned_until < now())
       and not exists (select 1 from public.dee_email_notifications n
                        where n.payload ->> 'dedupe_key' = v_key
                          and lower(n.recipient_email) = lower(u.email))
     order by u.created_at
  loop
    exit when v_n >= v_batch;
    -- skip people who unsubscribed from emails, and staff
    if v_has_subs then
      if exists (select 1 from public.newsletter_subscribers s
                  where lower(s.email) = lower(r.email)
                    and (s.unsubscribed_at is not null or lower(coalesce(s.status, '')) = 'unsubscribed')) then
        continue;
      end if;
    end if;
    if v_has_staff then
      if exists (select 1 from public.admin_users a where lower(a.email) = lower(r.email)) then continue; end if;
    end if;

    insert into public.dee_email_notifications (recipient_email, subject, event_type, payload, status)
    values (r.email, 'It''s withdrawal day on Riseroom 💸 Withdraw free today', 'riseroom_withdrawal_day', v_payload, 'pending');
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.dee_withdrawal_day_email_run() from public, anon, authenticated;

-- 5) Send one test to yourself first:  select dee_withdrawal_day_email_test('you@email.com');
create or replace function public.dee_withdrawal_day_email_test(p_email text)
returns text
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
begin
  insert into public.dee_email_notifications (recipient_email, subject, event_type, payload, status)
  values (trim(p_email), 'It''s withdrawal day on Riseroom 💸 Withdraw free today (test)', 'riseroom_withdrawal_day',
          public.dee__withdrawal_day_payload('test-' || extract(epoch from now())::bigint), 'pending');
  return 'Test queued to ' || trim(p_email) || '. Check the inbox (and spam) in a minute.';
end $$;
revoke all on function public.dee_withdrawal_day_email_test(text) from public, anon, authenticated;

-- 6) Schedule: every 15 minutes, 7:00–10:45 Lagos (06:00–09:45 UTC), Tuesday and Friday
do $$ begin
  perform cron.unschedule('riseroom-withdrawal-day-email');
exception when others then null; end $$;
select cron.schedule('riseroom-withdrawal-day-email', '*/15 6-9 * * 2,5',
                     'select public.dee_withdrawal_day_email_run()');

-- Check
select (select count(*) from auth.users where email_confirmed_at is not null and deleted_at is null) as members_who_will_get_it,
       (select schedule from cron.job where jobname = 'riseroom-withdrawal-day-email') as schedule;
