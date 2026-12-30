-- Browser/API roles need ordinary row CRUD, not table-maintenance privileges.
-- Do not remove service_role or owner grants, existing FKs, triggers, or RLS.
begin;
revoke truncate, trigger, references on table
  public.contractor_interests,
  public.contractor_reviews,
  public.external_quotes,
  public.market_quote_contributions,
  public.price_source_checks,
  public.price_sources,
  public.project_expenses,
  public.project_tasks
from public, anon, authenticated;
commit;
