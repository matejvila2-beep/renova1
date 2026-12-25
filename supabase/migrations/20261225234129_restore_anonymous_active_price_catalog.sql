-- Applied to RENOVA and verified: guests see active entries only.
alter policy "Public can read active price benchmarks"
  on public.price_benchmarks to authenticated;

create policy "Anonymous users read active price benchmarks"
  on public.price_benchmarks for select to anon
  using (is_active is true);
