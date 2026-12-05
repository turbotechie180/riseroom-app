-- Riseroom · 5 December 2026 · an approved task reward stays approved
-- Problem: a task reward was approved (money released to the balance) and then switched to
-- "Cancelled" by a later automatic check. From now on, once a task reward has been released,
-- nothing can cancel it automatically. (An admin can still reverse fraud on purpose by running
--   select set_config('dee.allow_task_reverse', 'on', true);  before the update, in the same transaction.)

-- 1) Guard on the money
create or replace function public.dee_task_reward_keep()
returns trigger
language plpgsql
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
begin
  if old.kind = 'task_reward' and old.status in ('available', 'requested', 'paid', 'spent')
     and new.status = 'reversed'
     and coalesce(current_setting('dee.allow_task_reverse', true), '') <> 'on' then
    new.status := old.status;                    -- keep it approved
  end if;
  return new;
end $$;
drop trigger if exists dee_task_reward_keep on public.dee_earning_ledger;
create trigger dee_task_reward_keep before update of status on public.dee_earning_ledger
  for each row execute function public.dee_task_reward_keep();

-- 2) Guard on the proof: a confirmed proof can't flip to rejected
create or replace function public.dee_task_entry_keep()
returns trigger
language plpgsql
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
begin
  if old.status = 'approved' and new.status = 'rejected'
     and coalesce(current_setting('dee.allow_task_reverse', true), '') <> 'on'
     and exists (select 1 from public.dee_earning_ledger l
                  where l.source_event_id = old.id and l.kind = 'task_reward'
                    and l.status in ('available', 'requested', 'paid', 'spent')) then
    new.status := old.status;
    new.reviewed_at := coalesce(old.reviewed_at, new.reviewed_at);
    new.reviewed_by := coalesce(old.reviewed_by, new.reviewed_by);
  end if;
  return new;
end $$;
drop trigger if exists dee_task_entry_keep on public.dee_task_entries;
create trigger dee_task_entry_keep before update of status on public.dee_task_entries
  for each row execute function public.dee_task_entry_keep();

-- 3) Give back rewards that were approved and then cancelled (last 14 days).
--    Approved rewards have a real release date; rejected-before-approval ones keep the year 2999.
with fixed as (
  update public.dee_earning_ledger l
     set status = 'available'
   where l.kind = 'task_reward' and l.status = 'reversed'
     and l.release_at < timestamptz '2999-01-01'
     and l.created_at > now() - interval '14 days'
  returning l.source_event_id, l.auth_user_id, l.amount_kobo
), entries as (
  update public.dee_task_entries e set status = 'approved'
    from fixed f where e.id = f.source_event_id and e.status = 'rejected'
  returning e.id
)
select (select count(*) from fixed) as rewards_restored,
       (select coalesce(sum(amount_kobo), 0) / 100 from fixed) as naira_restored,
       (select count(*) from entries) as proofs_set_back_to_approved;
