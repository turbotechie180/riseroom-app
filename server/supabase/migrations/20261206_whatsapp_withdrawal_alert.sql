-- TURBO help desk · free WhatsApp alert when a withdrawal reaches the bank.
-- When a withdrawal is confirmed by the bank (instant payouts) or marked paid by staff (manual payouts),
-- the database asks turbo-whatsapp to send the alert. turbo-whatsapp only sends it if the member messaged
-- +234 724 051 7341 in the last 24 hours, so it is a free reply and never a paid template.
-- It can never block or slow a withdrawal: any error is ignored. Safe to run more than once.

create or replace function public.dee_trg_wa_withdrawal_alert()
returns trigger language plpgsql security definer set search_path to 'pg_catalog','public','pg_temp' as $$
declare v_apikey text; v_secret text;
begin
  if not (
       (coalesce(new.admin_note, '') like 'Confirmed by the bank%' and coalesce(old.admin_note, '') not like 'Confirmed by the bank%')
    or (new.status = 'paid' and coalesce(old.status, '') <> 'paid'
        and coalesce(new.payment_reference, '') not like 'FLW-%' and coalesce(new.payment_reference, '') not like 'SENDING-%')
  ) then return new; end if;
  select decrypted_secret into v_apikey from vault.decrypted_secrets where name = 'dee_email_publishable_key';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'dee_topup_worker_secret';
  perform net.http_post(
    url := 'https://bgjnunzkasuptzdsorbv.supabase.co/functions/v1/turbo-whatsapp',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', coalesce(v_apikey, ''), 'x-topup-worker-secret', coalesce(v_secret, '')),
    body := jsonb_build_object('notify', 'withdrawal', 'id', new.id));
  return new;
exception when others then return new;
end $$;
revoke all on function public.dee_trg_wa_withdrawal_alert() from public, anon, authenticated;

drop trigger if exists trg_wa_withdrawal_alert on public.dee_earning_withdrawals;
create trigger trg_wa_withdrawal_alert after update on public.dee_earning_withdrawals
  for each row execute function public.dee_trg_wa_withdrawal_alert();

select 'WhatsApp withdrawal alerts ready' as done;
