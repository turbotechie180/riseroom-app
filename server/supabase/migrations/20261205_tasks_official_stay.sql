-- Riseroom · 5 December 2026 · Tasks: official tasks stay, paid ones end when used up
--   • Official tasks (made by DEE RECORDS, not from a promotion) show until YOU switch them off.
--   • Paid promotion tasks show only while paid and active, and disappear when their shares are used up.
--   • "Once" tasks pay each person once. "Daily" tasks pay each person once a day.
--     (That is enforced by dee_task_submit_proof from 20261205_task_rules.sql.)

create or replace function public.dee_tasks_for_me()
returns table(id uuid, title text, description text, links jsonb, reward_kobo integer, ends_at timestamptz,
              is_daily boolean, my_status text, my_reviewed boolean)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select t.id, t.title, t.description, t.links, t.reward_kobo, t.ends_at, t.is_daily,
         e.status, (e.reviewed_at is not null)
    from public.dee_tasks t
    left join public.dee_promo_campaigns c on c.task_id = t.id
    left join public.dee_task_entries e
      on e.task_id = t.id and e.user_id = auth.uid()
     and e.entry_date = case when t.is_daily then (now() at time zone 'Africa/Lagos')::date else date '1900-01-01' end
   where t.is_active
     and (t.starts_at is null or t.starts_at <= now())
     and (t.ends_at is null or t.ends_at > now())
     and (t.audience in ('all', 'listeners')
          or (t.audience = 'artists' and exists (select 1 from public.dee_artist_accounts a where a.auth_user_id = auth.uid())))
     and (not t.is_daily or e.status is distinct from 'approved')
     and (
       c.id is null                                   -- official task: shows until you switch it off
       or (c.status = 'active' and c.paid_at is not null
           and (e.id is not null                      -- people who already sent proof still see it
                or (select count(*) from public.dee_task_entries x
                     where x.task_id = t.id and x.status <> 'rejected') < coalesce(c.shares, 0)))
     )
     -- "first N people" limit on official tasks, if you set one
     and (t.max_completions is null or e.id is not null
          or (select count(*) from public.dee_task_entries x
               where x.task_id = t.id and x.status = 'approved'
                 and x.entry_date = case when t.is_daily then (now() at time zone 'Africa/Lagos')::date else date '1900-01-01' end) < t.max_completions)
   order by (c.id is null) desc, t.created_at desc;
$function$;

-- Switch back on the official tasks that the earlier "paid only" file switched off.
-- Only those exact rows (they share that run's transaction stamp); tasks you had switched off yourself stay off.
do $$
declare v_tx text; v_n int := 0;
begin
  select t.xmin::text into v_tx
    from public.dee_tasks t
   where not t.is_active
     and not exists (select 1 from public.dee_promo_campaigns c where c.task_id = t.id)
   group by t.xmin::text
   order by count(*) desc
   limit 1;
  if v_tx is not null then
    update public.dee_tasks t set is_active = true
     where t.xmin::text = v_tx and not t.is_active
       and not exists (select 1 from public.dee_promo_campaigns c where c.task_id = t.id);
    get diagnostics v_n = row_count;
  end if;
  raise notice 'Official tasks switched back on: %', v_n;
end $$;

select (select count(*) from public.dee_tasks t where t.is_active
          and not exists (select 1 from public.dee_promo_campaigns c where c.task_id = t.id)) as official_tasks_on,
       (select count(*) from public.dee_promo_campaigns where status = 'active' and paid_at is not null) as paid_campaigns_running;
