BEGIN;
-- Apply only after reviewed synthetic integration and coordinated deployment.
-- Lock writers during backfill, preserving all existing records.
LOCK TABLE public.profiles, public.projects, public.quotes IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE public.client_subscriptions (
 client_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 plan text NOT NULL DEFAULT 'free' CHECK(plan IN ('free','premium')),
 status text NOT NULL DEFAULT 'free' CHECK(status IN ('free','active','canceled','expired','past_due','incomplete','unpaid')),
 billing_interval text CHECK(billing_interval IN ('month','year')),
 current_period_end timestamptz,
 CHECK (plan <> 'free' OR (status = 'free' AND billing_interval IS NULL AND current_period_end IS NULL))
);
ALTER TABLE public.client_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.client_subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_subscriptions TO authenticated;
CREATE POLICY "Client reads own plan" ON public.client_subscriptions FOR SELECT TO authenticated USING (client_id = (SELECT auth.uid()));
CREATE TABLE private.client_active_project_usage (
 client_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 used integer NOT NULL CHECK(used >= 0)
);
CREATE TABLE private.contractor_monthly_quote_usage (
 contractor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 month_start date NOT NULL,
 used integer NOT NULL CHECK(used >= 0),
 PRIMARY KEY(contractor_id,month_start)
);
REVOKE ALL ON private.client_active_project_usage, private.contractor_monthly_quote_usage FROM PUBLIC, anon, authenticated;
INSERT INTO public.client_subscriptions(client_id) SELECT id FROM public.profiles WHERE role = 'client';
INSERT INTO private.client_active_project_usage(client_id,used)
 SELECT client_id,count(*)::integer FROM public.projects WHERE status IN ('draft','open','quoted','in_progress') GROUP BY client_id;
-- Historical timestamps are only a one-time migration seed. New quotes count
-- by server clock, not a caller-provided created_at.
INSERT INTO private.contractor_monthly_quote_usage(contractor_id,month_start,used)
 SELECT contractor_id,date_trunc('month',created_at AT TIME ZONE 'Europe/Zagreb')::date,count(*)::integer
 FROM public.quotes WHERE date_trunc('month',created_at AT TIME ZONE 'Europe/Zagreb')=date_trunc('month',statement_timestamp() AT TIME ZONE 'Europe/Zagreb')
 GROUP BY contractor_id, date_trunc('month',created_at AT TIME ZONE 'Europe/Zagreb')::date;
CREATE FUNCTION private.bootstrap_client_plan() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NEW.role='client' THEN
  INSERT INTO public.client_subscriptions(client_id) VALUES(NEW.id) ON CONFLICT(client_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.bootstrap_client_plan() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER bootstrap_client_plan AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.bootstrap_client_plan();
CREATE FUNCTION private.enforce_client_project_capacity() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE prior_active boolean:=false; next_active boolean:=false; actor uuid; cap integer; changed integer;
BEGIN
 IF TG_OP <> 'INSERT' THEN prior_active:=OLD.status IN ('draft','open','quoted','in_progress'); END IF;
 IF TG_OP <> 'DELETE' THEN next_active:=NEW.status IN ('draft','open','quoted','in_progress'); END IF;
 IF TG_OP='UPDATE' AND NEW.client_id<>OLD.client_id THEN RAISE EXCEPTION 'Promjena vlasnika projekta nije dopuštena.' USING ERRCODE='23514'; END IF;
 IF prior_active=next_active THEN RETURN NULL; END IF;
 IF next_active THEN
   actor:=NEW.client_id;
   SELECT CASE WHEN plan='premium' AND status='active' AND current_period_end>statement_timestamp() THEN 3 ELSE 1 END INTO cap
   FROM public.client_subscriptions WHERE client_id=actor;
   IF cap IS NULL THEN RAISE EXCEPTION 'Paket klijenta nije potvrđen.' USING ERRCODE='23514'; END IF;
   INSERT INTO private.client_active_project_usage(client_id,used) VALUES(actor,1)
    ON CONFLICT(client_id) DO UPDATE SET used=private.client_active_project_usage.used+1
    WHERE private.client_active_project_usage.used<cap;
   GET DIAGNOSTICS changed=ROW_COUNT;
   IF changed<>1 THEN RAISE EXCEPTION 'Dosegnut je limit aktivnih projekata (Free 1 / Premium 3).' USING ERRCODE='23514'; END IF;
 ELSE
   UPDATE private.client_active_project_usage SET used=used-1 WHERE client_id=OLD.client_id AND used>0;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION private.enforce_client_project_capacity() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_client_project_capacity AFTER INSERT OR UPDATE OF status,client_id OR DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION private.enforce_client_project_capacity();
CREATE FUNCTION private.enforce_contractor_quote_capacity() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE cap integer; month_key date:=date_trunc('month',statement_timestamp() AT TIME ZONE 'Europe/Zagreb')::date; changed integer;
BEGIN
 SELECT CASE WHEN plan='pro' AND status='active' AND current_period_end>statement_timestamp() THEN 15
  WHEN plan='free' AND status='free' THEN 1
  WHEN plan='pro' AND (status='canceled' OR (status='active' AND current_period_end<=statement_timestamp())) THEN 1
  ELSE NULL END INTO cap
 FROM public.contractor_subscriptions WHERE contractor_id=NEW.contractor_id;
 IF cap IS NULL THEN RAISE EXCEPTION 'Paket izvođača nije potvrđen.' USING ERRCODE='23514'; END IF;
 INSERT INTO private.contractor_monthly_quote_usage(contractor_id,month_start,used) VALUES(NEW.contractor_id,month_key,1)
 ON CONFLICT(contractor_id,month_start) DO UPDATE SET used=private.contractor_monthly_quote_usage.used+1
 WHERE private.contractor_monthly_quote_usage.used<cap;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'Dosegnut je mjesečni limit novih ponuda (Free 1 / Pro 15).' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION private.enforce_contractor_quote_capacity() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_contractor_quote_capacity AFTER INSERT ON public.quotes FOR EACH ROW EXECUTE FUNCTION private.enforce_contractor_quote_capacity();
-- A caller may compare exactly two quotes in their own project only while
-- account-wide Premium is active. Fetch source rows under existing RLS.
CREATE FUNCTION public.compare_owned_quotes(p_project uuid,p_quote_a uuid,p_quote_b uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR p_quote_a IS NULL OR p_quote_b IS NULL OR p_quote_a=p_quote_b
 OR NOT EXISTS(SELECT 1 FROM public.projects WHERE id=p_project AND client_id=auth.uid())
 OR NOT EXISTS(SELECT 1 FROM public.client_subscriptions WHERE client_id=auth.uid() AND plan='premium' AND status='active' AND current_period_end>statement_timestamp())
 THEN RAISE EXCEPTION 'Usporedba nije dostupna za ovaj račun.' USING ERRCODE='42501'; END IF;
 IF (SELECT count(*) FROM public.quotes WHERE project_id=p_project AND id IN(p_quote_a,p_quote_b))<>2
 THEN RAISE EXCEPTION 'Odaberi dvije ponude istog projekta.' USING ERRCODE='23514'; END IF;
 SELECT jsonb_agg(jsonb_build_object('id',q.id,'total',q.total_eur,'description',q.description,
   'items',coalesce((SELECT jsonb_agg(jsonb_build_object('name',i.name,'quantity',i.quantity,'unit',i.unit,'total',i.line_total_eur,'vat',i.vat_rate_percent,'includes_vat',i.price_includes_vat) ORDER BY i.name) FROM public.quote_line_items i WHERE i.quote_id=q.id),'[]'::jsonb)) ORDER BY CASE WHEN q.id=p_quote_a THEN 0 ELSE 1 END)
 INTO result FROM public.quotes q WHERE q.project_id=p_project AND q.id IN(p_quote_a,p_quote_b);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.compare_owned_quotes(uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.compare_owned_quotes(uuid,uuid,uuid) TO authenticated;
-- Return only the authenticated caller's protected usage count.
CREATE FUNCTION public.my_plan_usage() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid:=auth.uid(); actor_role text; n integer; cap integer; month_key date:=date_trunc('month',statement_timestamp() AT TIME ZONE 'Europe/Zagreb')::date;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Potrebna je prijava.' USING ERRCODE='42501'; END IF;
 SELECT role INTO actor_role FROM public.profiles WHERE id=actor;
 IF actor_role='client' THEN
  SELECT CASE WHEN plan='premium' AND status='active' AND current_period_end>statement_timestamp() THEN 3 ELSE 1 END INTO cap FROM public.client_subscriptions WHERE client_id=actor;
  SELECT used INTO n FROM private.client_active_project_usage WHERE client_id=actor;
 ELSIF actor_role='contractor' THEN
  SELECT CASE WHEN plan='pro' AND status='active' AND current_period_end>statement_timestamp() THEN 15
   WHEN plan='free' AND status='free' THEN 1
   WHEN plan='pro' AND (status='canceled' OR (status='active' AND current_period_end<=statement_timestamp())) THEN 1 ELSE NULL END INTO cap
  FROM public.contractor_subscriptions WHERE contractor_id=actor;
  SELECT used INTO n FROM private.contractor_monthly_quote_usage WHERE contractor_id=actor AND month_start=month_key;
 ELSE RAISE EXCEPTION 'Paket nije dostupan.' USING ERRCODE='42501'; END IF;
 IF cap IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('used',coalesce(n,0),'cap',cap,'role',actor_role,'month_start',CASE WHEN actor_role='contractor' THEN month_key ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.my_plan_usage() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_plan_usage() TO authenticated;
COMMIT;
