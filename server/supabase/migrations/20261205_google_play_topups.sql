-- Riseroom: Google Play wallet top-ups (Android app)
-- Additive only. Run in Supabase SQL Editor after a backup.
--
-- One row per Google Play purchase. The purchase token is unique, so the same purchase
-- can never add money twice, even if the app sends it again.

create table if not exists public.dee_play_purchases (
  id              uuid primary key default gen_random_uuid(),
  purchase_token  text not null unique,
  user_id         uuid not null references auth.users(id) on delete restrict,
  product_id      text not null,
  order_id        text,
  amount_kobo     bigint not null check (amount_kobo > 0),
  is_test         boolean not null default false,
  status          text not null default 'verified' check (status in ('verified','credited','refunded')),
  created_at      timestamptz not null default now(),
  credited_at     timestamptz,
  refunded_at     timestamptz
);

create index if not exists dee_play_purchases_user_idx on public.dee_play_purchases(user_id, created_at desc);

alter table public.dee_play_purchases enable row level security;
revoke all on public.dee_play_purchases from anon, authenticated;

-- People can see their own Google Play top-ups (for receipts).
drop policy if exists dee_play_purchases_own on public.dee_play_purchases;
create policy dee_play_purchases_own on public.dee_play_purchases
  for select to authenticated using (user_id = auth.uid());
grant select on public.dee_play_purchases to authenticated;

-- Called only by the play-verify-purchase Edge Function (service role), after Google
-- has confirmed the purchase. Records it and adds the money in one transaction.
create or replace function public.dee_play_credit_wallet(
  p_user_id uuid,
  p_purchase_token text,
  p_product_id text,
  p_order_id text,
  p_amount_kobo bigint,
  p_is_test boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.dee_play_purchases;
begin
  -- Lock or create the purchase row.
  insert into public.dee_play_purchases(purchase_token, user_id, product_id, order_id, amount_kobo, is_test)
  values (p_purchase_token, p_user_id, p_product_id, nullif(p_order_id, ''), p_amount_kobo, p_is_test)
  on conflict (purchase_token) do nothing;

  select * into v_row from public.dee_play_purchases
   where purchase_token = p_purchase_token for update;

  if v_row.user_id <> p_user_id then
    raise exception 'purchase belongs to another account';
  end if;
  if v_row.status = 'credited' then
    return jsonb_build_object('already', true, 'id', v_row.id);
  end if;

  -- ============================================================================
  -- ADD THE MONEY TO THE WALLET
  -- This must create a PAID deposit of p_amount_kobo for p_user_id, exactly the way
  -- a confirmed TURBO Pay (Flutterwave) wallet top-up does in flutterwave-verify,
  -- with reference 'play:' || coalesce(p_order_id, v_row.id::text).
  -- It is left switched off until it is connected to your deposits table, so no
  -- purchase can be marked done without the money really being added. Until then,
  -- purchases stay unfinished and Google refunds them automatically after 3 days.
  -- ============================================================================
  raise exception 'Google Play top-ups are not connected to the wallet yet';

  update public.dee_play_purchases
     set status = 'credited', credited_at = now()
   where id = v_row.id;

  return jsonb_build_object('credited', true, 'id', v_row.id);
end;
$$;

revoke all on function public.dee_play_credit_wallet(uuid, text, text, text, bigint, boolean) from public, anon, authenticated;
grant execute on function public.dee_play_credit_wallet(uuid, text, text, text, bigint, boolean) to service_role;
