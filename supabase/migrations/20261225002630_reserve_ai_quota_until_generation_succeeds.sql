ALTER TABLE private.ai_usage_events
  ADD COLUMN IF NOT EXISTS request_id uuid,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'consumed';

ALTER TABLE private.ai_usage_events
  ADD CONSTRAINT ai_usage_events_status_check
  CHECK (status IN ('pending', 'consumed'));

CREATE UNIQUE INDEX IF NOT EXISTS ai_usage_events_request_id_uidx
  ON private.ai_usage_events (request_id)
  WHERE request_id IS NOT NULL;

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
     AND created_at >= v_day_start
     AND (status = 'consumed' OR created_at >= pg_catalog.now() - interval '2 minutes');

  IF v_used >= v_daily_limit THEN
    RETURN false;
  END IF;

  INSERT INTO private.ai_usage_events (user_id, feature, status)
  VALUES (v_user_id, p_feature, 'consumed');

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_renova_ai_quota(p_feature text, p_request_id uuid)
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
  IF p_request_id IS NULL THEN
    RAISE EXCEPTION 'Request ID required';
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
     AND created_at >= v_day_start
     AND (status = 'consumed' OR created_at >= pg_catalog.now() - interval '2 minutes');

  IF v_used >= v_daily_limit THEN
    RETURN false;
  END IF;

  INSERT INTO private.ai_usage_events (user_id, feature, request_id, status)
  VALUES (v_user_id, p_feature, p_request_id, 'pending');

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_renova_ai_quota(p_user_id uuid, p_request_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF p_user_id IS NULL OR p_request_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE private.ai_usage_events
     SET status = 'consumed'
   WHERE user_id = p_user_id
     AND request_id = p_request_id
     AND status = 'pending';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_renova_ai_quota(p_user_id uuid, p_request_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted integer;
BEGIN
  IF p_user_id IS NULL OR p_request_id IS NULL THEN
    RETURN false;
  END IF;

  DELETE FROM private.ai_usage_events
   WHERE user_id = p_user_id
     AND request_id = p_request_id
     AND status = 'pending';

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_renova_ai_quota(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_renova_ai_quota(text) TO authenticated;

REVOKE ALL ON FUNCTION public.reserve_renova_ai_quota(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_renova_ai_quota(text, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.finalize_renova_ai_quota(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_renova_ai_quota(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_renova_ai_quota(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_renova_ai_quota(uuid, uuid) TO service_role;

COMMENT ON FUNCTION public.reserve_renova_ai_quota(text, uuid) IS
'Atomically reserves one of the fixed per-user UTC daily AI limits. Pending reservations count for two minutes until finalized or released by the server.';
COMMENT ON FUNCTION public.finalize_renova_ai_quota(uuid, uuid) IS
'Server-only: finalizes a successful AI request reservation as consumed.';
COMMENT ON FUNCTION public.release_renova_ai_quota(uuid, uuid) IS
'Server-only: releases a pending AI request reservation after provider failure.';
