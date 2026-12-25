DROP FUNCTION IF EXISTS public.consume_renova_ai_quota(text, integer);

CREATE OR REPLACE FUNCTION public.consume_renova_ai_quota(p_feature text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_daily_limit integer;
  v_used integer;
  v_day_start timestamptz := pg_catalog.date_trunc('day', pg_catalog.now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_daily_limit := CASE p_feature
    WHEN 'visualize' THEN 5
    WHEN 'quote' THEN 20
    ELSE NULL
  END;
  IF v_daily_limit IS NULL THEN
    RAISE EXCEPTION 'Invalid AI feature';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_feature, 0)
  );

  SELECT pg_catalog.count(*)::integer
    INTO v_used
    FROM private.ai_usage_events
   WHERE user_id = v_user_id
     AND feature = p_feature
     AND created_at >= v_day_start;

  IF v_used >= v_daily_limit THEN
    RETURN false;
  END IF;

  INSERT INTO private.ai_usage_events (user_id, feature)
  VALUES (v_user_id, p_feature);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_renova_ai_quota(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_renova_ai_quota(text) TO authenticated;
COMMENT ON FUNCTION public.consume_renova_ai_quota(text) IS
'Atomically enforces fixed per-user UTC daily limits: 5 visualizations and 20 AI quote drafts. Limits are server-defined and cannot be raised by callers.';
