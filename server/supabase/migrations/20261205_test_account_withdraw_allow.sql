-- Riseroom · let the test account past the old duplicate-account check (trg_block_duplicate_withdrawal)
-- That check skips anyone listed in dee_withdrawal_allowances, so the test account is added there.
do $$
declare v_uid uuid;
begin
  select id into v_uid from auth.users where lower(email) = 'smartdee346@outlook.com';
  if v_uid is null then raise notice 'Test account not found'; return; end if;
  if exists (select 1 from public.dee_withdrawal_allowances where auth_user_id = v_uid) then return; end if;
  begin
    insert into public.dee_withdrawal_allowances (auth_user_id) values (v_uid);
  exception when others then
    begin
      insert into public.dee_withdrawal_allowances (auth_user_id, reason) values (v_uid, 'Owner test account');
    exception when others then
      insert into public.dee_withdrawal_allowances (auth_user_id, reason, created_by) values (v_uid, 'Owner test account', 'owner');
    end;
  end;
end $$;

select u.email, exists (select 1 from public.dee_withdrawal_allowances a where a.auth_user_id = u.id) as allowed
  from auth.users u where lower(u.email) = 'smartdee346@outlook.com';
