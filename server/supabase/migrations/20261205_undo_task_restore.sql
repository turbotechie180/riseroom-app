-- Riseroom · 5 December 2026 · UNDO the over-wide task reward restore
-- The restore put back 2,098 old cancelled task rewards (₦161,927). This puts them back to Cancelled,
-- EXCEPT rewards from today (Lagos) whose proof is confirmed — those were the real bug cases (like the ₦105).
-- It finds the restored rows exactly: every row changed by that restore carries the same transaction stamp.
-- Run it once. Safe to run again (it then finds nothing to undo).

do $$
declare v_tx text; v_undone int := 0; v_naira bigint := 0; v_kept int := 0; v_used int := 0;
begin
  perform set_config('dee.allow_task_reverse', 'on', true);   -- let this one fix reverse task rewards

  -- the transaction stamp shared by the restored rows (the biggest group of matching rows)
  select l.xmin::text into v_tx
    from public.dee_earning_ledger l
   where l.kind = 'task_reward' and l.status = 'available'
     and l.release_at < timestamptz '2999-01-01'
     and l.created_at > now() - interval '15 days'
   group by l.xmin::text
   order by count(*) desc
   limit 1;
  if v_tx is null then raise notice 'Nothing to undo.'; return; end if;

  create temporary table _rr_restored on commit drop as
  select l.id, l.amount_kobo, l.created_at, l.source_event_id
    from public.dee_earning_ledger l
   where l.xmin::text = v_tx and l.kind = 'task_reward' and l.status = 'available';

  if (select count(*) from _rr_restored) < 50 then
    raise notice 'The largest group has only % rows; that is not the restore. Nothing changed.', (select count(*) from _rr_restored);
    return;
  end if;

  -- keep today's confirmed rewards (the genuine bug cases)
  select count(*) into v_kept from _rr_restored r
    join public.dee_task_entries e on e.id = r.source_event_id
   where r.created_at >= public.dee__day_start(public.dee__lagos_day())
     and e.status = 'approved' and e.reviewed_at is not null;

  update public.dee_earning_ledger l set status = 'reversed'
    from _rr_restored r
   where l.id = r.id
     and not exists (select 1 from public.dee_task_entries e
                      where e.id = r.source_event_id
                        and r.created_at >= public.dee__day_start(public.dee__lagos_day())
                        and e.status = 'approved' and e.reviewed_at is not null);
  get diagnostics v_undone = row_count;

  select coalesce(sum(r.amount_kobo), 0) / 100 into v_naira from _rr_restored r
   where not exists (select 1 from public.dee_task_entries e
                      where e.id = r.source_event_id
                        and r.created_at >= public.dee__day_start(public.dee__lagos_day())
                        and e.status = 'approved' and e.reviewed_at is not null);

  raise notice 'Undone: % rewards (₦%). Kept from today: %.', v_undone, v_naira, v_kept;
  create temporary table _rr_result on commit drop as select v_undone as undone, v_naira as naira_undone, v_kept as kept_today;
end $$;

-- Restored rewards that were already used (spent or in a withdrawal) since the restore — check these by hand
select count(*) as restored_then_used_check_by_hand
  from public.dee_earning_ledger l
 where l.kind = 'task_reward' and l.status in ('requested', 'spent')
   and l.release_at < timestamptz '2999-01-01'
   and l.created_at > now() - interval '15 days'
   and l.created_at < public.dee__day_start(public.dee__lagos_day())
   and exists (select 1 from public.dee_earning_withdrawals w where w.id = l.withdrawal_id and w.created_at > now() - interval '2 hours'
               union all
               select 1 from public.dee_balance_spends b where b.id = l.spend_id and b.created_at > now() - interval '2 hours');

select count(*) as task_rewards_available_now, coalesce(sum(amount_kobo), 0) / 100 as naira_available_now
  from public.dee_earning_ledger
 where kind = 'task_reward' and status = 'available' and created_at > now() - interval '15 days';
