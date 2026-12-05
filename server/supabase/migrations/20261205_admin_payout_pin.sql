-- DEE RECORDS · admin wallet PIN for the new dee-payout function
-- The old dee-payout code was replaced, so the admin PIN is stored fresh here.
-- After running this, open the admin wallet and set your 4-digit PIN again (choose a NEW one).
create extension if not exists pgcrypto;

create table if not exists public.dee_admin_payout_pins (
  auth_user_id uuid primary key,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz default now()
);
alter table public.dee_admin_payout_pins enable row level security;   -- no one reads it from the browser

create or replace function public.dee_admin_pin_save(p_user uuid, p_new text, p_current text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r public.dee_admin_payout_pins%rowtype;
begin
  if coalesce(p_new, '') !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'error', 'Enter a 4-digit PIN.'); end if;
  if p_new ~ '^(\d)\1{3}$' or p_new in ('1234', '4321') then return jsonb_build_object('ok', false, 'error', 'Choose a PIN that is harder to guess.'); end if;
  select * into r from public.dee_admin_payout_pins where auth_user_id = p_user for update;
  if found then
    if r.locked_until is not null and r.locked_until > now() then return jsonb_build_object('ok', false, 'error', 'Too many wrong PINs. Try again in 30 minutes.'); end if;
    if crypt(coalesce(p_current, ''), r.pin_hash) <> r.pin_hash then
      update public.dee_admin_payout_pins set failed = failed + 1,
             locked_until = case when failed + 1 >= 5 then now() + interval '30 minutes' else null end where auth_user_id = p_user;
      return jsonb_build_object('ok', false, 'error', 'Your current PIN is wrong.');
    end if;
  end if;
  insert into public.dee_admin_payout_pins (auth_user_id, pin_hash) values (p_user, crypt(p_new, gen_salt('bf', 8)))
  on conflict (auth_user_id) do update set pin_hash = excluded.pin_hash, failed = 0, locked_until = null, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dee_admin_pin_check(p_user uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r public.dee_admin_payout_pins%rowtype;
begin
  select * into r from public.dee_admin_payout_pins where auth_user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Set your PIN first (top of the admin wallet).'); end if;
  if r.locked_until is not null and r.locked_until > now() then return jsonb_build_object('ok', false, 'error', 'Too many wrong PINs. Try again in 30 minutes.'); end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' or crypt(p_pin, r.pin_hash) <> r.pin_hash then
    update public.dee_admin_payout_pins set failed = failed + 1,
           locked_until = case when failed + 1 >= 5 then now() + interval '30 minutes' else null end where auth_user_id = p_user;
    return jsonb_build_object('ok', false, 'error', case when r.failed + 1 >= 5 then 'Too many wrong PINs. Try again in 30 minutes.' else 'Wrong PIN. ' || (4 - r.failed) || ' tries left.' end);
  end if;
  update public.dee_admin_payout_pins set failed = 0, locked_until = null where auth_user_id = p_user;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.dee_admin_pin_save(uuid, text, text) from public, anon, authenticated;
revoke all on function public.dee_admin_pin_check(uuid, text) from public, anon, authenticated;
grant execute on function public.dee_admin_pin_save(uuid, text, text) to service_role;
grant execute on function public.dee_admin_pin_check(uuid, text) to service_role;

-- The admin wallet asks this to know whether to show "Set PIN" or "Change PIN"
drop function if exists public.dee_admin_pin_is_set();
create function public.dee_admin_pin_is_set()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.dee_admin_payout_pins where auth_user_id = auth.uid());
$$;
grant execute on function public.dee_admin_pin_is_set() to authenticated;

select 'admin PIN storage ready: set a new PIN in the admin wallet' as done;
