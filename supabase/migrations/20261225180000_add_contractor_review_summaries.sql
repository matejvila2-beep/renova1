-- Aggregate verified project reviews without loading every review row on directory pages.
-- security_invoker keeps the underlying contractor_reviews RLS policies in force.
create or replace view public.contractor_review_summaries
with (security_invoker = true)
as
select
  contractor_id,
  count(*)::bigint as review_count,
  round(avg(rating)::numeric, 2) as average_rating
from public.contractor_reviews
group by contractor_id;

comment on view public.contractor_review_summaries is
  'Public aggregate of reviews attached to completed projects; underlying RLS remains enforced.';

grant select on public.contractor_review_summaries to anon, authenticated;

-- Reviews are public-read and authenticated-client insert only.
-- Remove unused write privileges that are not needed by the product.
revoke insert, update, delete, truncate, references, trigger
  on public.contractor_reviews from anon;
revoke update, delete, truncate, references, trigger
  on public.contractor_reviews from authenticated;
grant select on public.contractor_reviews to anon, authenticated;
grant insert on public.contractor_reviews to authenticated;
