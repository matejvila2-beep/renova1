-- Consolidate duplicate SELECT policies while preserving admin visibility.
DROP POLICY "Admins read all contractor profiles" ON public.contractor_profiles;

ALTER POLICY "Contractors can read their own subscription"
ON public.contractor_subscriptions
USING (
  contractor_id = (SELECT auth.uid())
  OR (SELECT private.current_profile_role()) = 'admin'::user_role
);

ALTER POLICY "Users read own profile"
ON public.profiles
USING (
  id = (SELECT auth.uid())
  OR (SELECT private.current_profile_role()) = 'admin'::user_role
);

ALTER POLICY "Projects visible to participants and contractors"
ON public.projects
USING (
  client_id = (SELECT auth.uid())
  OR (SELECT private.is_project_member(projects.id))
  OR (
    status = 'open'::project_status
    AND (SELECT private.current_profile_role()) = 'contractor'::user_role
  )
  OR (SELECT private.current_profile_role()) = 'admin'::user_role
);

ALTER POLICY "Participants see quotes"
ON public.quotes
USING (
  contractor_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = quotes.project_id
      AND p.client_id = (SELECT auth.uid())
  )
  OR (SELECT private.current_profile_role()) = 'admin'::user_role
);

DROP POLICY "Admins manage price benchmarks" ON public.price_benchmarks;

CREATE POLICY "Admins insert price benchmarks"
ON public.price_benchmarks FOR INSERT TO authenticated
WITH CHECK ((SELECT private.current_profile_role()) = 'admin'::user_role);

CREATE POLICY "Admins update price benchmarks"
ON public.price_benchmarks FOR UPDATE TO authenticated
USING ((SELECT private.current_profile_role()) = 'admin'::user_role)
WITH CHECK ((SELECT private.current_profile_role()) = 'admin'::user_role);

CREATE POLICY "Admins delete price benchmarks"
ON public.price_benchmarks FOR DELETE TO authenticated
USING ((SELECT private.current_profile_role()) = 'admin'::user_role);

ALTER POLICY "Public can read active price benchmarks"
ON public.price_benchmarks
USING (
  is_active = true
  OR (
    (SELECT auth.uid()) IS NOT NULL
    AND (SELECT private.current_profile_role()) = 'admin'::user_role
  )
);
