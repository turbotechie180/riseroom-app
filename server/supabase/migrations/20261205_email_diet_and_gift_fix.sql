-- Riseroom · 5 December 2026
-- 1) Email diet: only the important emails are sent.
-- 2) Stop the false "DEE RECORDS gifted you ₦..." notice that appeared after paying from the wallet.
-- Safe to run more than once. Supabase Auth emails (confirm email, reset password) are not touched.

-- ============ 1) EMAIL DIET ============
-- Every app email goes through public.dee_email_notifications. This filter runs before a row is
-- saved: anything not on the list below is simply not queued, so it is never sent.
--
-- Emails that STILL go out:
--   0. Welcome email when someone signs up                 (artist_account_welcome)
--   1. Payment receipt for TURBO Pay payments              (payment_verified_customer, not small wallet receipts)
--   2. Admin: payment received                             (payment_verified_admin)
--   3. Gift card code to the buyer                         (riseroom_gift_card)
--   4. Song decision: approved / changes / not approved,
--      and "your release is live" for distribution         (artist_submission_*)
--   5. Withdrawal sent or rejected                         (artist_withdrawal_sent / _rejected)
--   + one safety alert to admin when a paid wallet top-up could not be added (rare, money at risk)
--
-- Everything else stops by email (new task / new release broadcasts to every member, sign-up and
-- withdrawal-request alerts to admin, sign-in and device alerts, "almost done", "Top song of the week",
-- small wallet receipts, support "waiting for you" reminders...). They still show inside the app.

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

  if e = 'payment_verified_customer' then
    -- wallet purchases (super likes, airtime, frames...) no longer email a receipt; the app has it
    return s not like 'Your Riseroom receipt:%';
  end if;

  if e in ('artist_submission_approved', 'artist_submission_changes_requested',
           'artist_submission_not_approved', 'artist_submission_rejected') then
    -- this event name is also used for extra messages; keep only the real decision and release-live notes
    if s like '🏆%' or s like '🔥%' or s like '🎧%'
       or s like '%is now in Listen & Earn%' or s like '%uploaded your song%' then
      return false;
    end if;
    return true;
  end if;

  if e = 'ceo_alert' and s like 'A wallet payment could not be added%' then return true; end if;

  return false;
end $$;

create or replace function public.dee_email_filter()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
begin
  if not public.dee_email_allowed(new.event_type, new.subject, new.payload) then
    return null;                       -- not saved, not sent
  end if;
  -- same email to the same person within 30 minutes: send it once
  if exists (select 1 from public.dee_email_notifications n
              where lower(n.recipient_email) = lower(new.recipient_email)
                and n.subject = new.subject
                and n.created_at > now() - interval '30 minutes') then
    return null;
  end if;
  return new;
exception when others then
  return new;                          -- a filter problem never blocks a payment or sign-up
end $$;

create index if not exists dee_email_notifications_recipient_recent
  on public.dee_email_notifications (lower(recipient_email), created_at desc);

drop trigger if exists dee_email_filter on public.dee_email_notifications;
create trigger dee_email_filter
  before insert on public.dee_email_notifications
  for each row execute function public.dee_email_filter();

-- Clear emails already waiting in the queue that are no longer wanted
delete from public.dee_email_notifications
 where status = 'pending'
   and not public.dee_email_allowed(event_type, subject, payload);


-- ============ 2) FALSE "GIFTED YOU" NOTICE ============
-- When someone pays from the wallet, the unspent part of their balance is written back as a new
-- wallet line, and the gift alert mistook that line for a new gift from DEE RECORDS.
-- This guard drops a "gifted you" notice when the same payment just spent wallet money.

create or replace function public.dee_gift_notice_guard()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare
  v_xid text := (pg_current_xact_id()::text::numeric % 4294967296)::text;
  v_spending boolean := false;
begin
  if coalesce(new.title, '') !~* 'gifted you' or new.auth_user_id is null then return new; end if;

  -- wallet lines marked as spent in this same payment
  select exists (select 1 from public.dee_earning_ledger l
                  where l.auth_user_id = new.auth_user_id
                    and l.status = 'spent'
                    and l.xmin::text = v_xid)
    into v_spending;

  -- or a wallet purchase recorded in this same payment
  if not v_spending and to_regclass('public.dee_balance_spends') is not null then
    begin
      execute 'select exists (select 1 from public.dee_balance_spends b where b.auth_user_id = $1 and b.xmin::text = $2)'
        into v_spending using new.auth_user_id, v_xid;
    exception when others then null;
    end;
  end if;

  if v_spending then return null; end if;
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists dee_gift_notice_guard on public.dee_artist_notifications;
create trigger dee_gift_notice_guard
  before insert on public.dee_artist_notifications
  for each row execute function public.dee_gift_notice_guard();


-- ============ CHECK ============
-- Shows the two functions behind the gift notice, in case anything still looks wrong.
select p.proname as function_name, pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('dee_trg_admin_gift_notify', 'dee__spend', 'dee_bonus_as_credit');
