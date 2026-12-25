begin;

select plan(19);

select has_table('public', 'contractor_stripe_accounts', 'contractor Stripe account table exists');
select has_table('public', 'project_milestone_payments', 'milestone payment table exists');
select has_table('public', 'stripe_connect_webhook_events', 'Connect webhook event table exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.contractor_stripe_accounts'::regclass),
  'contractor Stripe accounts have RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.project_milestone_payments'::regclass),
  'milestone payments have RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.stripe_connect_webhook_events'::regclass),
  'Connect webhook events have RLS enabled'
);

select ok(
  not has_table_privilege('anon', 'public.contractor_stripe_accounts', 'SELECT'),
  'anonymous users cannot read connected account IDs'
);
select ok(
  has_table_privilege('authenticated', 'public.contractor_stripe_accounts', 'SELECT')
  and not has_table_privilege('authenticated', 'public.contractor_stripe_accounts', 'INSERT')
  and not has_table_privilege('authenticated', 'public.contractor_stripe_accounts', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.contractor_stripe_accounts', 'DELETE'),
  'authenticated users can read but cannot change connected account records'
);
select ok(
  not has_table_privilege('anon', 'public.project_milestone_payments', 'SELECT'),
  'anonymous users cannot read milestone payment records'
);
select ok(
  has_table_privilege('authenticated', 'public.project_milestone_payments', 'SELECT')
  and not has_table_privilege('authenticated', 'public.project_milestone_payments', 'INSERT')
  and not has_table_privilege('authenticated', 'public.project_milestone_payments', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.project_milestone_payments', 'DELETE'),
  'authenticated users can read but cannot change payment records'
);
select ok(
  not has_table_privilege('anon', 'public.stripe_connect_webhook_events', 'SELECT')
  and not has_table_privilege('authenticated', 'public.stripe_connect_webhook_events', 'SELECT'),
  'webhook event records are not exposed to client roles'
);
select ok(
  has_table_privilege('service_role', 'public.stripe_connect_webhook_events', 'SELECT,INSERT,UPDATE,DELETE'),
  'server service role can process webhook events'
);

select has_column('public', 'project_milestone_payments', 'stripe_refund_id', 'refund Stripe ID is stored');
select has_column('public', 'project_milestone_payments', 'refund_requested_by', 'refund requester is auditable');
select has_column('public', 'project_milestone_payments', 'refund_attempt', 'refund attempts are counted for idempotency');
select has_column('public', 'project_milestone_payments', 'stripe_dispute_id', 'Stripe dispute ID is stored separately');
select has_column('public', 'project_milestone_payments', 'stripe_dispute_status', 'Stripe dispute status is stored separately');
select has_column('public', 'project_milestone_payments', 'disputed_at', 'Stripe dispute timestamp is stored');
select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.project_milestone_payments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%refund_pending%'
  ),
  'payment status constraint accepts refund_pending'
);

select * from finish();
rollback;
