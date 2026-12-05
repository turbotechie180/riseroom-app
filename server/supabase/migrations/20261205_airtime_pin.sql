-- Riseroom · airtime needs the TURBO Pay PIN, the same 4-digit PIN as withdrawals
-- The app now calls dee_topup_request_pin. The old direct call is closed to members so the PIN can't be skipped.
create extension if not exists pgcrypto;

create or replace function public.dee_topup_request_pin(p_kind text, p_network text, p_phone text, p_amount_kobo bigint, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'extensions', 'pg_temp'
as $$
declare v_me uuid := auth.uid(); r public.dee_withdraw_pins%rowtype;
begin
  if v_me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into r from public.dee_withdraw_pins where auth_user_id = v_me for update;
  if not found then
    return jsonb_build_object('success', false, 'message', 'Create your TURBO Pay PIN first (More › TURBO Pay PIN).');
  end if;
  if r.locked_until is not null and r.locked_until > now() then
    return jsonb_build_object('success', false, 'message', 'Too many wrong PINs. Try again in 30 minutes.');
  end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' or crypt(p_pin, r.pin_hash) <> r.pin_hash then
    update public.dee_withdraw_pins set failed = failed + 1,
           locked_until = case when failed + 1 >= 5 then now() + interval '30 minutes' else null end
     where auth_user_id = v_me;
    return jsonb_build_object('success', false, 'message',
      case when r.failed + 1 >= 5 then 'Too many wrong PINs. Try again in 30 minutes.'
           else 'Wrong PIN. ' || (4 - r.failed) || ' tries left.' end);
  end if;
  update public.dee_withdraw_pins set failed = 0, locked_until = null where auth_user_id = v_me;

  perform public.dee_topup_request(p_kind, p_network, p_phone, p_amount_kobo);
  return jsonb_build_object('success', true);
end $$;

revoke all on function public.dee_topup_request_pin(text, text, text, bigint, text) from public, anon;
grant execute on function public.dee_topup_request_pin(text, text, text, bigint, text) to authenticated;

-- members can no longer call the old one directly (the PIN function above still can)
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'dee_topup_request' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

select 'airtime now needs the TURBO Pay PIN' as done;
