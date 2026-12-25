-- Keep Stripe dispute lifecycle separate from the milestone payment/refund lifecycle.
-- This prevents an out-of-order dispute event from hiding an in-flight refund.
alter table public.project_milestone_payments
  add column if not exists stripe_dispute_id text,
  add column if not exists stripe_dispute_status text,
  add column if not exists disputed_at timestamptz;

create index if not exists project_milestone_payments_dispute_idx
  on public.project_milestone_payments(stripe_dispute_status, disputed_at desc)
  where stripe_dispute_id is not null;
