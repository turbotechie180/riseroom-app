-- Riseroom · 5 December 2026 · paid tasks show at the top, official tasks below them
-- Same rules as before (official stay until switched off, paid end when used up); only the order changes.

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
   order by (c.id is not null) desc, t.created_at desc;   -- paid tasks first, then official
$function$;

select 'paid tasks now show first' as done;
