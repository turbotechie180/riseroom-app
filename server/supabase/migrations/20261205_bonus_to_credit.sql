-- Riseroom · 5 December 2026
-- The ₦500 bonus becomes CREDIT ("Added money"): it can be spent in Riseroom
-- (super likes, gifts, promotions, services) but it can't be withdrawn.
--
-- What it does, for each member:
--   • finds what is still unspent of their ₦500 bonus in earnings, including the part left over
--     after paying from the wallet (that part keeps the bonus's date but lost its marker);
--   • moves exactly that amount to Added money;
--   • marks those earnings lines as moved, so they are no longer withdrawable.
-- Bonus money already spent, or already in a withdrawal request, is left as it is.
-- Safe to run more than once: lines already moved are not moved again.

do $$
declare
  v_bonus constant uuid := '5e1b0c00-0000-4000-8000-202612050001';
  v_members int := 0; v_kobo bigint := 0;
begin
  create temporary table _rr_bonus_move on commit drop as
  with bonus as (           -- the bonus line of each member (one per member) and its date
    select l.auth_user_id, l.created_at
      from public.dee_earning_ledger l
     where l.source_event_id = v_bonus
  )
  select l.id, l.auth_user_id, l.amount_kobo
    from public.dee_earning_ledger l
    join bonus b on b.auth_user_id = l.auth_user_id
   where l.kind = 'admin_credit'
     and l.status = 'available'
     and (l.source_event_id = v_bonus                                   -- the bonus itself
          or (l.source_event_id is null and l.created_at = b.created_at)); -- what was left of it after a wallet payment

  -- lock each member like a payment does, so nothing is spent while we move it
  perform pg_advisory_xact_lock(hashtext(u.auth_user_id::text))
     from (select distinct auth_user_id from _rr_bonus_move) u;

  -- add it to Added money
  insert into public.dee_wallet_credits (auth_user_id, balance_kobo)
  select auth_user_id, sum(amount_kobo) from _rr_bonus_move group by auth_user_id
  on conflict (auth_user_id) do update
     set balance_kobo = public.dee_wallet_credits.balance_kobo + excluded.balance_kobo,
         updated_at = now();

  -- take it out of withdrawable earnings
  update public.dee_earning_ledger l set status = 'reversed'
    from _rr_bonus_move m where l.id = m.id;

  select count(distinct auth_user_id), coalesce(sum(amount_kobo), 0) into v_members, v_kobo from _rr_bonus_move;
  raise notice 'Moved to credit: % members, ₦%', v_members, v_kobo / 100;
end $$;

-- Tell members what changed (one notice each, only for members who had the bonus)
insert into public.dee_artist_notifications (auth_user_id, title, message)
select distinct l.auth_user_id,
       '🎁 Your ₦500 bonus is now credit',
       'Your ₦500 bonus is in Added money. Use it for super likes, gifts, promotions and other Riseroom services. It can''t be withdrawn.'
  from public.dee_earning_ledger l
 where l.source_event_id = '5e1b0c00-0000-4000-8000-202612050001'::uuid
   and not exists (select 1 from public.dee_artist_notifications n
                    where n.auth_user_id = l.auth_user_id and n.title = '🎁 Your ₦500 bonus is now credit');

-- Check
select (select count(*) from public.dee_earning_ledger
         where source_event_id = '5e1b0c00-0000-4000-8000-202612050001'::uuid and status = 'reversed') as bonus_moved_to_credit,
       (select count(*) from public.dee_earning_ledger
         where source_event_id = '5e1b0c00-0000-4000-8000-202612050001'::uuid and status = 'available') as bonus_still_withdrawable,
       (select count(*) from public.dee_earning_ledger
         where source_event_id = '5e1b0c00-0000-4000-8000-202612050001'::uuid and status in ('requested', 'paid')) as already_in_withdrawals;
