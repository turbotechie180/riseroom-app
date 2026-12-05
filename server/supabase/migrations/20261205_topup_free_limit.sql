-- Riseroom · 5 December 2026 · automatic airtime: at most 16 a day (keeps the free Fixie plan free)
alter table public.dee_spend_settings add column if not exists topup_auto_daily_count integer not null default 16;
update public.dee_spend_settings set topup_auto_daily_count = 16 where id = true;
select topup_auto, topup_auto_daily_count from public.dee_spend_settings where id = true;
