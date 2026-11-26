-- GiftStock schema. Run once in the Supabase SQL editor (or `supabase db push`).
--
-- The app's server talks to these tables with the service-role key. Row-level security is on for
-- every table, so the public (anon) key and signed-in browsers can only ever read their own rows,
-- and can't write anything directly.

create extension if not exists pgcrypto;

-- One row per signed-in person (sender or friend).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text not null default '',
  tm_user_id text unique,          -- their True Markets user (created on first use)
  deposit_address text,            -- their wallet address on the funding chain (Base)
  created_at timestamptz not null default now()
);

create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                    -- the /g/<code> link
  sender_id uuid not null references public.profiles (id) on delete cascade,
  sender_name text not null,
  recipient_name text not null check (char_length(recipient_name) between 1 and 40),
  note text not null default '' check (char_length(note) <= 140),
  asset_key text not null check (asset_key in ('apple', 'bitcoin', 'solana', 'ethereum')),
  amount_cents integer not null check (amount_cents between 100 and 2500),
  hold_cents integer not null check (hold_cents >= amount_cents),   -- amount + fee buffer
  funded_by text not null default 'sender' check (funded_by in ('sender', 'demo')),
  status text not null default 'pending'
    check (status in ('pending', 'claiming', 'completed', 'failed', 'cancelled', 'expired')),
  claim_type text check (claim_type in ('asset', 'usdc')),
  recipient_id uuid references public.profiles (id) on delete set null,
  recipient_country text,
  claim_started_at timestamptz,
  claim_step text check (claim_step in ('transferring', 'transferred', 'buying', 'done')),
  transfer_id text,
  transfer_tx text,
  transfer_explorer_url text,
  order_id text,
  order_tx text,
  order_explorer_url text,
  executed_qty text,
  executed_value_cents integer,
  fee text,
  fallback_reason text,
  error text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  cancelled_at timestamptz
);

create index gifts_sender_idx on public.gifts (sender_id, created_at desc);
create index gifts_recipient_idx on public.gifts (recipient_id, created_at desc);
create index gifts_expiry_idx on public.gifts (expires_at) where status = 'pending';

-- Money set aside for gifts that haven't been claimed yet. A view over gifts, so it can never
-- drift out of sync: a reservation ends the moment its gift is claimed, cancelled or expires.
create view public.reservations
with (security_invoker = true) as
select id as gift_id, sender_id as user_id, funded_by, hold_cents as amount_cents, created_at, expires_at
from public.gifts
where status in ('pending', 'claiming');

-- Judge mode: one row per demo gift, used for the per-person, per-day and total limits.
create table public.demo_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  gift_id uuid references public.gifts (id) on delete set null,
  amount_cents integer not null,
  created_at timestamptz not null default now()
);
create index demo_usage_user_idx on public.demo_usage (user_id);
create index demo_usage_day_idx on public.demo_usage (created_at);

-- Row-level security: read your own rows only. No write policies: writes go through the server.
alter table public.profiles enable row level security;
alter table public.gifts enable row level security;
alter table public.demo_usage enable row level security;

create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "read gifts I sent or received" on public.gifts
  for select to authenticated using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
create policy "read own demo usage" on public.demo_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- Creates a gift only if the paying wallet still covers it after every existing reservation.
-- The advisory lock serialises gifts from the same payer, so two at once can't spend the same
-- dollars. Judge-mode gifts also check the per-person, per-day and total demo limits.
create or replace function public.create_gift(
  p_code text,
  p_sender_id uuid,
  p_sender_name text,
  p_recipient_name text,
  p_note text,
  p_asset_key text,
  p_amount_cents integer,
  p_hold_cents integer,
  p_funded_by text,
  p_expires_at timestamptz,
  p_available_cents integer,
  p_demo_per_person integer default null,
  p_demo_per_day_cents integer default null,
  p_demo_total_cents integer default null
) returns public.gifts
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.gifts;
  reserved integer;
begin
  if p_funded_by = 'demo' then
    perform pg_advisory_xact_lock(hashtext('giftstock:demo'));
    if (select count(*) from demo_usage where user_id = p_sender_id) >= p_demo_per_person then
      raise exception 'demo_limit_person';
    end if;
    if (select coalesce(sum(amount_cents), 0) from demo_usage
        where created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc')
       + p_hold_cents > p_demo_per_day_cents then
      raise exception 'demo_limit_day';
    end if;
    if (select coalesce(sum(amount_cents), 0) from demo_usage) + p_hold_cents > p_demo_total_cents then
      raise exception 'demo_budget';
    end if;
    select coalesce(sum(hold_cents), 0) into reserved
      from gifts where funded_by = 'demo' and status in ('pending', 'claiming');
  else
    perform pg_advisory_xact_lock(hashtext('giftstock:sender:' || p_sender_id::text));
    select coalesce(sum(hold_cents), 0) into reserved
      from gifts where funded_by = 'sender' and sender_id = p_sender_id and status in ('pending', 'claiming');
  end if;

  if reserved + p_hold_cents > p_available_cents then
    raise exception 'insufficient_balance';
  end if;

  insert into gifts (code, sender_id, sender_name, recipient_name, note, asset_key,
                     amount_cents, hold_cents, funded_by, expires_at)
  values (p_code, p_sender_id, p_sender_name, p_recipient_name, p_note, p_asset_key,
          p_amount_cents, p_hold_cents, p_funded_by, p_expires_at)
  returning * into g;

  if p_funded_by = 'demo' then
    insert into demo_usage (user_id, gift_id, amount_cents) values (p_sender_id, g.id, p_hold_cents);
  end if;
  return g;
end;
$$;

-- Only the server (service role) may call it.
revoke execute on function public.create_gift from public, anon, authenticated;
grant execute on function public.create_gift to service_role;
