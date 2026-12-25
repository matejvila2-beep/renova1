-- Stripe Connect marketplace groundwork.
-- This migration only stores onboarding/payment state. It does not move funds.
-- Requires the project_payment_milestones table from the preceding payment-plan migration.

create table if not exists public.contractor_stripe_accounts (
  contractor_id uuid primary key references public.profiles(id) on delete cascade,
  stripe_account_id text not null unique,
  country text not null default 'HR' check (country = 'HR'),
  entity_type text not null check (entity_type in ('individual','company')),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
  onboarding_status text not null default 'pending'
    check (onboarding_status in ('pending','restricted','enabled')),
  transfer_capability_status text not null default 'pending'
    check (transfer_capability_status in ('pending','active','inactive')),
  details_submitted boolean not null default false,
  payouts_enabled boolean not null default false,
  requirements_due text[] not null default '{}',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.contractor_stripe_accounts enable row level security;
revoke all on public.contractor_stripe_accounts from anon, authenticated, public;
grant select on public.contractor_stripe_accounts to authenticated;
grant all on public.contractor_stripe_accounts to service_role;

drop policy if exists "Contractors and admins read own Stripe account status" on public.contractor_stripe_accounts;
create policy "Contractors and admins read own Stripe account status"
  on public.contractor_stripe_accounts for select to authenticated
  using (
    contractor_id = (select auth.uid())
    or (select private.current_profile_role()) = 'admin'::public.user_role
  );

create table if not exists public.project_milestone_payments (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.project_payment_milestones(id) on delete restrict,
  attempt_number integer not null check (attempt_number > 0),
  project_id uuid not null references public.projects(id) on delete restrict,
  quote_id uuid not null references public.quotes(id) on delete restrict,
  client_id uuid not null references public.profiles(id) on delete restrict,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  amount_eur numeric(12,2) not null check (amount_eur > 0),
  platform_fee_eur numeric(12,2) not null default 0 check (platform_fee_eur >= 0 and platform_fee_eur <= amount_eur),
  currency text not null default 'eur' check (currency = 'eur'),
  stripe_account_id text not null,
  checkout_session_id text unique,
  payment_intent_id text unique,
  status text not null default 'creating'
    check (status in ('creating','pending','processing','paid','failed','expired','refunded','partially_refunded','disputed')),
  paid_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (milestone_id, attempt_number)
);

create unique index if not exists project_milestone_payments_one_open_attempt_idx
  on public.project_milestone_payments(milestone_id)
  where status in ('creating','pending','processing','paid','disputed');

create index if not exists project_milestone_payments_project_created_idx
  on public.project_milestone_payments(project_id, created_at desc);

alter table public.project_milestone_payments enable row level security;
revoke all on public.project_milestone_payments from anon, authenticated, public;
grant select on public.project_milestone_payments to authenticated;
grant all on public.project_milestone_payments to service_role;

drop policy if exists "Project parties and admins read milestone payments" on public.project_milestone_payments;
create policy "Project parties and admins read milestone payments"
  on public.project_milestone_payments for select to authenticated
  using (
    client_id = (select auth.uid())
    or contractor_id = (select auth.uid())
    or (select private.current_profile_role()) = 'admin'::public.user_role
  );

-- Stripe Connect webhooks are processed only by the server using the service role.
create table if not exists public.stripe_connect_webhook_events (
  id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

alter table public.stripe_connect_webhook_events enable row level security;
revoke all on public.stripe_connect_webhook_events from anon, authenticated, public;
grant all on public.stripe_connect_webhook_events to service_role;
