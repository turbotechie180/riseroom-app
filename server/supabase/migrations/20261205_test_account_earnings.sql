-- Riseroom · 5 December 2026 · ₦20,000 real earnings on the test account (smartdee346@outlook.com)
-- Earnings are what airtime is paid from, so this lets you test airtime for real.
-- Dated past the 24-hour hold so it is ready to use now. Added once: running again adds nothing.
-- Careful: airtime sent from it is real (paid from your Flutterwave balance), and it could be withdrawn
-- (withdrawals still wait for your review).

insert into public.dee_earning_ledger (auth_user_id, kind, amount_kobo, status, release_at, created_at, source_event_id)
select u.id, 'admin_credit', 2000000, 'available', now(),
       now() - make_interval(days => coalesce((select hold_days from public.dee_earning_settings where id = true), 1) + 1),
       '7e570000-0000-4000-8000-202612050020'::uuid
  from auth.users u
 where lower(u.email) = 'smartdee346@outlook.com'
   and public.dee__is_test_account(u.id)
   and not exists (select 1 from public.dee_earning_ledger l
                    where l.source_event_id = '7e570000-0000-4000-8000-202612050020'::uuid);

select u.email,
       public.dee__spendable(u.id, true) / 100 as earnings_ready_naira,
       public.dee__spendable(u.id, false) / 100 as added_money_naira
  from auth.users u where lower(u.email) = 'smartdee346@outlook.com';
