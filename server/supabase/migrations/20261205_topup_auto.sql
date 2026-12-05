-- Riseroom · 5 December 2026 · send airtime and data automatically (Flutterwave Bills)
-- Run this AFTER deploying the edge function dee-topup-send and adding its secrets.
-- Before you run it, replace PASTE-THE-SAME-SECRET-HERE below with your TOPUP_WORKER_SECRET.

-- 1) Switch and safety cap
alter table public.dee_spend_settings add column if not exists topup_auto boolean not null default false;
alter table public.dee_spend_settings add column if not exists topup_auto_daily_cap_kobo bigint not null default 2000000; -- ₦20,000 a day across all members

-- 2) The worker secret, kept in Vault (same value as the edge function's TOPUP_WORKER_SECRET)
do $$
begin
  if exists (select 1 from vault.secrets where name = 'dee_topup_worker_secret') then
    perform vault.update_secret((select id from vault.secrets where name = 'dee_topup_worker_secret'), 'PASTE-THE-SAME-SECRET-HERE');
  else
    perform vault.create_secret('PASTE-THE-SAME-SECRET-HERE', 'dee_topup_worker_secret');
  end if;
end $$;

-- 3) Call the sender right after each new top-up request
create or replace function public.dee_trigger_topup_worker()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $$
declare v_apikey text; v_secret text;
begin
  if not coalesce((select topup_auto from public.dee_spend_settings where id = true), false) then return new; end if;
  select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
  if v_apikey is null or v_secret is null then raise warning 'Top-up worker secrets missing from Vault.'; return new; end if;
  perform net.http_post(
    url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/dee-topup-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', v_apikey, 'x-topup-worker-secret', v_secret),
    body := jsonb_build_object('id', new.id)
  );
  return new;
exception when others then
  return new;   -- never block the member's request; the admin queue still has it
end $$;

drop trigger if exists dee_topup_worker on public.dee_topups;
create trigger dee_topup_worker after insert on public.dee_topups
  for each row execute function public.dee_trigger_topup_worker();

-- 4) Turn it on (set to false to go back to sending by hand)
update public.dee_spend_settings set topup_auto = true where id = true;

select topup_auto, topup_auto_daily_cap_kobo / 100 as daily_cap_naira from public.dee_spend_settings where id = true;
