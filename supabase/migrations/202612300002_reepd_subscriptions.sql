-- Subscription entitlements are written only by a trusted billing/admin service.
-- Do not grant clients insert/update access to this table.
create table public.reepd_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('free','plus','pro')),
  status text not null check (status in ('active','inactive','past_due','cancelled')),
  provider text,
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.reepd_subscriptions enable row level security;
revoke all on public.reepd_subscriptions from public, anon, authenticated;
grant select on public.reepd_subscriptions to service_role;
