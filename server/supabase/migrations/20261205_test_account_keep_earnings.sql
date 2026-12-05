-- Riseroom · 5 December 2026 · test account keeps every earning
-- smartdee346@outlook.com: listen, song and task earnings are never cancelled, and the ones
-- already cancelled are given back. The ₦500 bonus that was moved to Added money is NOT
-- given back (it is already in Added money). Only the test account is touched.

-- 1) Stop future cancellations for the test account
create or replace function public.dee_test_account_keep_earnings()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
begin
  if new.status = 'reversed' and old.status in ('pending', 'available')
     and old.kind in ('listener', 'owner', 'task_reward')
     and public.dee__is_test_account(old.auth_user_id) then
    new.status := old.status;            -- test account: earnings stay
  end if;
  return new;
end $$;

drop trigger if exists dee_test_account_keep_earnings on public.dee_earning_ledger;
create trigger dee_test_account_keep_earnings
  before update of status on public.dee_earning_ledger
  for each row execute function public.dee_test_account_keep_earnings();

-- 2) Give back the test account's cancelled listen, song and task earnings
with t as (select u.id from auth.users u where lower(u.email) = 'smartdee346@outlook.com'),
fixed as (
  update public.dee_earning_ledger l
     set status = 'available', release_at = least(coalesce(l.release_at, now()), now())
    from t
   where l.auth_user_id = t.id
     and l.status = 'reversed'
     and l.kind in ('listener', 'owner', 'task_reward')
  returning l.amount_kobo
)
select count(*) as earnings_given_back, coalesce(sum(amount_kobo), 0) / 100.0 as naira_given_back from fixed;

-- 3) For your information: are other members' listen earnings being cancelled a lot? (last 7 days)
select kind, count(*) as cancelled_last_7_days, sum(amount_kobo) / 100.0 as naira
  from public.dee_earning_ledger
 where status = 'reversed' and created_at > now() - interval '7 days'
 group by kind order by 2 desc;
