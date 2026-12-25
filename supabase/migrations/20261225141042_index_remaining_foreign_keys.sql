create index if not exists contractor_reviews_client_id_idx
  on public.contractor_reviews (client_id);
create index if not exists external_quotes_client_id_idx
  on public.external_quotes (client_id);
create index if not exists external_quotes_project_id_idx
  on public.external_quotes (project_id);
