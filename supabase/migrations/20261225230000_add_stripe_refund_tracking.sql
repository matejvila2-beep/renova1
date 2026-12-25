-- Track full Stripe destination-charge refunds initiated by RENOVA administrators.
-- This migration does not issue refunds or change any live Stripe settings.

alter table public.project_milestone_payments
  drop constraint if exists project_milestone_payments_status_check;

alter table public.project_milestone_payments
  add constraint project_milestone_payments_status_check
  check (status in (
    'creating','pending','processing','paid','failed','expired',
    'refund_pending','refunded','partially_refunded','disputed'
  ));

alter table public.project_milestone_payments
  add column if not exists stripe_refund_id text unique,
  add column if not exists refund_requested_at timestamptz,
  add column if not exists refund_requested_by uuid references public.profiles(id) on delete set null,
  add column if not exists refund_reason text,
  add column if not exists refunded_at timestamptz,\n  add column if not exists refund_attempt integer not null default 0 check (refund_attempt >= 0);

create index if not exists project_milestone_payments_refund_queue_idx
  on public.project_milestone_payments(status, refund_requested_at desc)
  where status = 'refund_pending';

drop index if exists public.project_milestone_payments_one_open_attempt_idx;
create unique index project_milestone_payments_one_open_attempt_idx
  on public.project_milestone_payments(milestone_id)
  where status in ('creating','pending','processing','paid','refund_pending','disputed');
