-- Make the accepted-quote rollup respect the caller's RLS policies.
-- Only authenticated users can query the view; admins retain access through
-- the explicit admin branch in the quote_line_items SELECT policy.

ALTER POLICY "Project participants read quote line items"
ON public.quote_line_items
USING (
  (SELECT private.current_profile_role()) = 'admin'::user_role
  OR EXISTS (
    SELECT 1
    FROM public.quotes q
    JOIN public.projects p ON p.id = q.project_id
    WHERE q.id = quote_line_items.quote_id
      AND (
        p.client_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1
          FROM public.project_members pm
          WHERE pm.project_id = p.id
            AND pm.user_id = (SELECT auth.uid())
        )
        OR q.contractor_id = (SELECT auth.uid())
      )
  )
);

ALTER VIEW public.market_price_rollups
SET (security_invoker = true);

REVOKE ALL PRIVILEGES ON TABLE public.market_price_rollups FROM anon;
GRANT SELECT ON TABLE public.market_price_rollups TO authenticated;
