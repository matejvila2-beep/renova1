DROP FUNCTION IF EXISTS public.reserve_renova_ai_quota(text, uuid);

CREATE OR REPLACE FUNCTION public.reserve_renova_ai_quota(
  p_user_id uuid,
  p_feature text,
  p_request_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_daily_limit integer;
  v_used integer;
  v_day_start timestamptz := pg_catalog.date_trunc('day', pg_catalog.now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
BEGIN
  IF p_user_id IS NULL OR p_request_id IS NULL THEN
    RAISE EXCEPTION 'User ID and request ID required';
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
    pg_catalog.hashtextextended(p_user_id::text || ':' || p_feature, 0)
  );

  SELECT pg_catalog.count(*)::integer
    INTO v_used
    FROM private.ai_usage_events
   WHERE user_id = p_user_id
     AND feature = p_feature
     AND created_at >= v_day_start
     AND (status = 'consumed' OR created_at >= pg_catalog.now() - interval '2 minutes');

  IF v_used >= v_daily_limit THEN
    RETURN false;
  END IF;

  INSERT INTO private.ai_usage_events (user_id, feature, request_id, status)
  VALUES (p_user_id, p_feature, p_request_id, 'pending');

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_renova_ai_quota(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_renova_ai_quota(uuid, text, uuid) TO service_role;

COMMENT ON FUNCTION public.reserve_renova_ai_quota(uuid, text, uuid) IS
'Server-only atomic reservation for fixed per-user UTC daily AI limits. Pending reservations count for two minutes until finalized or released by the server.';
