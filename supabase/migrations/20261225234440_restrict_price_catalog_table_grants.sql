-- Applied and verified: guests only read, authenticated administrator CRUD stays RLS-gated.
revoke insert, update, delete, truncate, references, trigger, maintain
  on public.price_benchmarks from anon;
revoke truncate, references, trigger, maintain
  on public.price_benchmarks from authenticated;
