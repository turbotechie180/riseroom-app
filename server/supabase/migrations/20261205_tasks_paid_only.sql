-- Riseroom · 5 December 2026 · Tasks: only paid promotion campaigns, and only until they are done
-- A task shows when:
--   • it belongs to a promotion campaign that is paid and active, and
--   • the campaign still has shares left (entries waiting or approved < shares bought).
-- When the approved shares reach what the artist paid for, the campaign is marked completed
-- and its task switches off. Tasks without a paid campaign no longer show.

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
    join public.dee_promo_campaigns c
      on c.task_id = t.id and c.status = 'active' and c.paid_at is not null
    left join public.dee_task_entries e
      on e.task_id = t.id and e.user_id = auth.uid()
     and e.entry_date = case when t.is_daily then (now() at time zone 'Africa/Lagos')::date else date '1900-01-01' end
   where t.is_active
     and (t.starts_at is null or t.starts_at <= now())
     and (t.ends_at is null or t.ends_at > now())
     and (t.audience in ('all', 'listeners')
          or (t.audience = 'artists' and exists (select 1 from public.dee_artist_accounts a where a.auth_user_id = auth.uid())))
     and (not t.is_daily or e.status is distinct from 'approved')
     -- shares left: keep showing it to people who already sent proof, hide it from new people once full
     and (e.id is not null
          or (select count(*) from public.dee_task_entries x
               where x.task_id = t.id and x.status <> 'rejected') < coalesce(c.shares, 0))
   order by t.created_at desc;
$function$;

-- Close a campaign when its approved shares reach what was paid for
create or replace function public.dee_promo_close_when_done()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare c public.dee_promo_campaigns%rowtype; v_ok int;
begin
  if new.status <> 'approved' then return new; end if;
  select * into c from public.dee_promo_campaigns where task_id = new.task_id and status = 'active' limit 1;
  if not found then return new; end if;
  select count(*) into v_ok from public.dee_task_entries where task_id = new.task_id and status = 'approved';
  if v_ok >= coalesce(c.shares, 0) then
    update public.dee_promo_campaigns set status = 'completed' where id = c.id;
    update public.dee_tasks set is_active = false where id = new.task_id;
  end if;
  return new;
exception when others then
  return new;   -- never block a review
end $$;

drop trigger if exists dee_promo_close_when_done on public.dee_task_entries;
create trigger dee_promo_close_when_done
  after insert or update of status on public.dee_task_entries
  for each row execute function public.dee_promo_close_when_done();

-- Switch off tasks that have no paid, active campaign, and close campaigns already full
update public.dee_promo_campaigns c set status = 'completed'
 where c.status = 'active'
   and (select count(*) from public.dee_task_entries x where x.task_id = c.task_id and x.status = 'approved') >= coalesce(c.shares, 0);
update public.dee_tasks t set is_active = false
 where t.is_active
   and not exists (select 1 from public.dee_promo_campaigns c where c.task_id = t.id and c.status = 'active' and c.paid_at is not null);

select (select count(*) from public.dee_tasks where is_active) as tasks_showing,
       (select count(*) from public.dee_promo_campaigns where status = 'active') as active_paid_campaigns;
