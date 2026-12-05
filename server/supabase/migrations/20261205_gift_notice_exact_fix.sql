-- Riseroom · 5 December 2026 · exact fix for the false "DEE RECORDS gifted you ₦..." notice
-- Cause (from dee__spend): paying from the wallet splits a ₦500 bonus line into "spent" + "the rest".
-- "The rest" is a new admin_credit line, so the gift alert fired. That line keeps the OLD date,
-- while a real gift is dated now. The alert now ignores lines that carry an old date.

create or replace function public.dee_trg_admin_gift_notify()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
declare j jsonb := to_jsonb(new); amt text; note text;
begin
  if coalesce(j ->> 'kind', '') <> 'admin_credit' then return null; end if;
  if nullif(j ->> 'source_event_id', '') is not null then return null; end if;   -- streak bonuses etc. have their own message
  if coalesce((j ->> 'amount_kobo')::numeric, 0) <= 0 or new.auth_user_id is null then return null; end if;
  -- the rest of a balance after a wallet payment keeps its old date: not a gift
  if new.created_at is not null and new.created_at < now() - interval '2 minutes' then return null; end if;
  if nullif(j ->> 'spend_id', '') is not null then return null; end if;
  begin
    amt  := '₦' || to_char((j ->> 'amount_kobo')::numeric / 100, 'FM999,999,990');
    note := nullif(trim(coalesce(j ->> 'note', j ->> 'reason', j ->> 'description', j ->> 'admin_note', '')), '');
    begin
      if exists (select 1 from public.dee_artist_notifications n
                  where n.auth_user_id = new.auth_user_id and n.created_at > now() - interval '15 seconds'
                    and n.title like '%' || amt || '%') then
        return null;
      end if;
    exception when others then null;
    end;
    insert into public.dee_artist_notifications (auth_user_id, title, message)
    values (new.auth_user_id, '🎁 DEE RECORDS gifted you ' || amt,
            'DEE RECORDS added ' || amt || ' to your wallet.' ||
            case when note is not null and note not ilike 'a gift from dee records%' then ' Message: ' || note else '' end ||
            ' You can see it in your Wallet now.');
  exception when others then null;
  end;
  return null;
end $function$;

-- Remove the false notices already sent: a "gifted you" notice made in the same moment as a wallet payment
do $$
begin
  delete from public.dee_artist_notifications n
   where n.title like '🎁 DEE RECORDS gifted you%'
     and exists (select 1 from public.dee_balance_spends b
                  where b.auth_user_id = n.auth_user_id
                    and b.created_at between n.created_at - interval '2 seconds' and n.created_at + interval '2 seconds');
exception when others then raise notice 'Old notices not cleaned: %', sqlerrm;
end $$;

select count(*) as false_gift_notices_left
from public.dee_artist_notifications n
where n.title like '🎁 DEE RECORDS gifted you%'
  and exists (select 1 from public.dee_balance_spends b
               where b.auth_user_id = n.auth_user_id
                 and b.created_at between n.created_at - interval '2 seconds' and n.created_at + interval '2 seconds');
