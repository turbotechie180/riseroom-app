-- Riseroom · every 5 minutes, confirm with Flutterwave that instant withdrawals really reached the bank.
-- If a transfer FAILED, it goes back to the admin wallet with the reason, and the member is told.
create extension if not exists pg_cron;

create or replace function public.dee_payout_confirm_run()
returns void language plpgsql security definer set search_path to 'pg_catalog', 'public', 'pg_temp' as $$
declare v_apikey text; v_secret text;
begin
  if not exists (select 1 from public.dee_earning_withdrawals
                  where status = 'paid' and payment_reference like 'FLW-%' and admin_note like 'Sent instantly%') then return; end if;
  select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
  perform net.http_post(
    url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/dee-payout-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(v_apikey, ''), 'x-topup-worker-secret', coalesce(v_secret, '')),
    body := jsonb_build_object('verify', true));
end $$;
revoke all on function public.dee_payout_confirm_run() from public, anon, authenticated;

do $$ begin perform cron.unschedule('riseroom-payout-confirm'); exception when others then null; end $$;
select cron.schedule('riseroom-payout-confirm', '*/5 * * * *', 'select public.dee_payout_confirm_run()');

select public.dee_payout_confirm_run();   -- check now
select 'payout confirmation runs every 5 minutes' as done;
