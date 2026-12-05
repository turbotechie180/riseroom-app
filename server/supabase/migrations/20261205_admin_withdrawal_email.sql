-- Riseroom · email the owner every time a withdrawal is paid (instant or by hand)
-- 1) PUT YOUR EMAIL on the next line, then run the whole file.
-- 2) To stop the emails later:  update dee_spend_settings set payout_alert_email = null;

alter table public.dee_spend_settings add column if not exists payout_alert_email text;
update public.dee_spend_settings set payout_alert_email = 'PUT-YOUR-EMAIL-HERE';

-- let this email through the email filter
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
  if e = 'admin_withdrawal_paid' then return true; end if;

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

create or replace function public.dee_admin_withdrawal_paid_email()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $$
declare
  v_to text; v_member text; v_sent bigint; v_how text; v_early boolean;
begin
  if new.status <> 'paid' or old.status = 'paid' then return new; end if;
  select payout_alert_email into v_to from public.dee_spend_settings limit 1;
  if v_to is null or v_to !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return new; end if;

  select email into v_member from auth.users where id = new.auth_user_id;
  v_sent := greatest(new.amount_kobo / 100 - 50, 0);
  v_early := new.amount_kobo < 50000;
  v_how := case when coalesce(new.payment_reference, '') like 'FLW-%' then 'Sent instantly by TURBO Pay (Flutterwave ' || substr(new.payment_reference, 5) || ')'
                else 'Marked as paid by hand (' || coalesce(new.reviewed_by, 'staff') || ')' end;

  insert into public.dee_email_notifications (recipient_email, subject, event_type, payload, status)
  values (v_to,
          'Withdrawal paid: ₦' || v_sent || ' to ' || coalesce(new.bank_name, 'bank') || ' (' || coalesce(v_member, 'member') || ')',
          'admin_withdrawal_paid',
          jsonb_build_object(
            'title', 'Withdrawal paid',
            'heading', '₦' || v_sent || ' sent to ' || coalesce(new.account_name, 'a member'),
            'status', case when v_early then 'Early withdrawal' else 'Free-day withdrawal' end,
            'message', 'Member: ' || coalesce(v_member, 'unknown') || E'\n' ||
                       'Sent to bank: ₦' || v_sent || ' (' || coalesce(new.bank_name, '') || ' •••• ' || right(coalesce(new.account_number, ''), 4) || ')' || E'\n' ||
                       'Taken from their earnings: ₦' || (new.amount_kobo / 100) ||
                         case when v_early then ' after the 50% early fee (Riseroom kept ₦250 + ₦50)' else ' (Riseroom kept the ₦50 charge)' end || E'\n' ||
                       v_how,
            'button_text', 'Open admin wallet',
            'link', 'https://deerecords.com.ng/admin-wallet.html',
            'dedupe_key', 'wdpaid:' || new.id),
          'pending');
  return new;
exception when others then
  return new;                     -- an email problem never blocks a payout
end $$;

drop trigger if exists dee_admin_withdrawal_paid_email on public.dee_earning_withdrawals;
create trigger dee_admin_withdrawal_paid_email
  after update of status on public.dee_earning_withdrawals
  for each row execute function public.dee_admin_withdrawal_paid_email();

select payout_alert_email as emails_go_to from public.dee_spend_settings limit 1;
