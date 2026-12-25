CREATE TABLE IF NOT EXISTS private.ai_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature text NOT NULL CHECK (feature IN ('visualize', 'quote')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_usage_events_user_feature_created_idx
  ON private.ai_usage_events (user_id, feature, created_at DESC);

ALTER TABLE private.ai_usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.ai_usage_events FROM anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.consume_renova_ai_quota(
  p_feature text,
  p_daily_limit integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_used integer;
  v_day_start timestamptz := pg_catalog.date_trunc('day', pg_catalog.now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_feature NOT IN ('visualize', 'quote') OR p_daily_limit < 1 OR p_daily_limit > 100 THEN
    RAISE EXCEPTION 'Invalid AI quota parameters';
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

  IF v_used >= p_daily_limit THEN
    RETURN false;
  END IF;

  INSERT INTO private.ai_usage_events (user_id, feature)
  VALUES (v_user_id, p_feature);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_renova_ai_quota(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_renova_ai_quota(text, integer) TO authenticated;
