-- Give every new contractor a free subscription and city profile field.
-- Keep company-directory profiles opt-in: contractors can submit offers before publishing a directory profile.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role public.user_role;
  v_name text;
  v_city text;
BEGIN
  v_role := CASE
    WHEN new.raw_user_meta_data->>'role' = 'contractor'
      THEN 'contractor'::public.user_role
    ELSE 'client'::public.user_role
  END;
  v_name := nullif(btrim(new.raw_user_meta_data->>'full_name'), '');
  v_city := left(nullif(btrim(new.raw_user_meta_data->>'city'), ''), 100);

  INSERT INTO public.profiles(id, role, full_name, city)
  VALUES (new.id, v_role, v_name, v_city);

  IF v_role = 'contractor'::public.user_role THEN
    INSERT INTO public.contractor_subscriptions(contractor_id, plan, billing_interval, status)
    VALUES (new.id, 'free', NULL, 'free')
    ON CONFLICT (contractor_id) DO NOTHING;
  END IF;

  RETURN new;
END;
$function$;

-- Existing contractors also receive the free package unless they already have a subscription.
INSERT INTO public.contractor_subscriptions(contractor_id, plan, billing_interval, status)
SELECT p.id, 'free', NULL, 'free'
FROM public.profiles p
WHERE p.role = 'contractor'::public.user_role
ON CONFLICT (contractor_id) DO NOTHING;

-- A directory profile is optional for sending a quote. Requiring one blocked new contractors
-- who had not yet published their public company profile.
DROP POLICY IF EXISTS "Contractor creates own quote" ON public.quotes;
CREATE POLICY "Contractor creates own quote"
ON public.quotes
FOR INSERT
TO authenticated
WITH CHECK (
  contractor_id = (SELECT auth.uid())
  AND (SELECT private.current_profile_role()) = 'contractor'::public.user_role
  AND EXISTS (
    SELECT 1
    FROM public.projects p
    WHERE p.id = quotes.project_id
      AND p.status = 'open'::public.project_status
  )
);
