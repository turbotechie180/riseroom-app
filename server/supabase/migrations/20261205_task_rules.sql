-- Riseroom task rules
--   * A task pays ONCE per person, unless it is marked Daily (then once per person per day).
--   * Resending proof after a rejection never creates a second payment.
--   * max_completions ("first N people") is enforced; full tasks disappear from the list.
--   * The database itself refuses a second entry for the same task/person/day.
-- Supabase: SQL Editor -> paste all -> Run.

-- 1. Database lock: one entry per task, person and day (day is fixed for one-time tasks)
do $$
begin
  create unique index if not exists dee_task_entries_once on public.dee_task_entries (task_id, user_id, entry_date);
exception when others then
  raise notice 'Could not add the one-entry lock: some people already have duplicate entries. Send this message to your developer.';
end $$;

-- 2. Submitting proof
create or replace function public.dee_task_submit_proof(p_task uuid, p_proof_path text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_day date;
  v_task public.dee_tasks%rowtype;
  v_entry public.dee_task_entries%rowtype;
  v_done integer;
begin
  if v_uid is null then raise exception 'Sign in first'; end if;

  select * into v_task from public.dee_tasks where id = p_task and is_active;
  if not found then raise exception 'Task not available'; end if;
  if v_task.starts_at is not null and v_task.starts_at > now() then raise exception 'Task has not started yet'; end if;
  if v_task.ends_at is not null and v_task.ends_at < now() then raise exception 'Task has ended'; end if;

  v_day := case when v_task.is_daily then v_today else date '1900-01-01' end;

  if p_proof_path is null or left(p_proof_path, length(v_uid::text) + 1) <> v_uid::text || '/' then
    raise exception 'Bad proof path';
  end if;

  perform pg_advisory_xact_lock(hashtext('task:' || p_task::text || ':' || v_uid::text));

  select * into v_entry from public.dee_task_entries
   where task_id = p_task and user_id = v_uid and entry_date = v_day;

  if found and v_entry.status = 'approved' and v_entry.reviewed_at is null then
    return jsonb_build_object('status', 'pending');
  end if;
  if found and v_entry.status = 'approved' then
    return jsonb_build_object('status', 'paid', 'message',
      case when v_task.is_daily then 'You have done this task today. Come back tomorrow.' else 'You have already done this task. It pays once.' end);
  end if;

  -- "First N people": count everyone else who has done it (per day for daily tasks)
  if v_task.max_completions is not null and not found then
    select count(*) into v_done from public.dee_task_entries
     where task_id = p_task and status = 'approved' and entry_date = v_day;
    if v_done >= v_task.max_completions then
      raise exception 'This task is full. Look out for the next one.';
    end if;
  end if;

  insert into public.dee_task_entries (task_id, user_id, status, proof_path, created_at, entry_date)
  values (p_task, v_uid, 'approved', p_proof_path, now(), v_day)
  on conflict (task_id, user_id, entry_date) do update set
    status = 'approved',
    proof_path = excluded.proof_path,
    reviewed_at = null,
    reviewed_by = null,
    created_at = now()
  returning * into v_entry;

  -- One payment per entry: reuse it after a resend, never add a second one
  if exists (select 1 from public.dee_earning_ledger
              where source_event_id = v_entry.id and kind = 'task_reward' and status <> 'reversed') then
    update public.dee_earning_ledger
       set status = 'pending', release_at = '2999-12-31 00:00:00+00'
     where source_event_id = v_entry.id and kind = 'task_reward' and status in ('pending');
  elsif v_task.reward_kobo > 0 then
    insert into public.dee_earning_ledger (auth_user_id, kind, amount_kobo, status, release_at, source_event_id)
    values (v_uid, 'task_reward', v_task.reward_kobo, 'pending', '2999-12-31 00:00:00+00', v_entry.id);
  end if;

  perform public.dee_ceo_alert('tasks', 'Task proof sent',
    'A task proof is waiting for review.', 'task-proof:' || v_entry.id::text);

  return jsonb_build_object('status', 'pending');
end;
$function$;

-- 3. Task list: hide tasks that are full (people who already did it still see it as Done)
create or replace function public.dee_tasks_for_me()
 returns table(id uuid, title text, description text, links jsonb, reward_kobo integer, ends_at timestamp with time zone, is_daily boolean, my_status text, my_reviewed boolean)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select t.id, t.title, t.description, t.links, t.reward_kobo, t.ends_at, t.is_daily,
         e.status,
         (e.reviewed_at is not null)
  from public.dee_tasks t
  left join public.dee_task_entries e
    on e.task_id = t.id
   and e.user_id = auth.uid()
   and e.entry_date = case when t.is_daily
                           then (now() at time zone 'Africa/Lagos')::date
                           else date '1900-01-01' end
  where t.is_active
    and (t.starts_at is null or t.starts_at <= now())
    and (t.ends_at is null or t.ends_at > now())
    and (
      t.audience in ('all','listeners')
      or (t.audience = 'artists' and exists (
            select 1 from public.dee_artist_accounts a where a.auth_user_id = auth.uid()))
    )
    and (not t.is_daily or e.status is distinct from 'approved')
    and (
      t.max_completions is null or e.id is not null
      or (select count(*) from public.dee_task_entries x
           where x.task_id = t.id and x.status = 'approved'
             and x.entry_date = case when t.is_daily then (now() at time zone 'Africa/Lagos')::date else date '1900-01-01' end)
         < t.max_completions
    )
  order by t.created_at desc;
$function$;
