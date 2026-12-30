BEGIN;
CREATE TABLE public.saved_quote_comparisons (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
 client_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 source_kind text NOT NULL CHECK(source_kind IN ('internal','external')),
 quote_a uuid NOT NULL, quote_b uuid NOT NULL CHECK(quote_a<>quote_b),
 evidence jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_quote_comparisons_owner_project_created ON public.saved_quote_comparisons(client_id,project_id,created_at DESC);
ALTER TABLE public.saved_quote_comparisons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saved_quote_comparisons FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.saved_quote_comparisons TO authenticated;
CREATE POLICY "Owner reads saved comparisons" ON public.saved_quote_comparisons FOR SELECT TO authenticated
 USING(client_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.projects p WHERE p.id=project_id AND p.client_id=(SELECT auth.uid())));
CREATE FUNCTION private.store_quote_comparison(p_project uuid,p_kind text,p_a uuid,p_b uuid,p_evidence jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); result uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||p_project::text,0));
 IF (SELECT count(*) FROM public.saved_quote_comparisons WHERE project_id=p_project AND client_id=actor)>=100
 THEN RAISE EXCEPTION 'Najviše 100 spremljenih nalaza po projektu.' USING ERRCODE='23514'; END IF;
 INSERT INTO public.saved_quote_comparisons(project_id,client_id,source_kind,quote_a,quote_b,evidence)
 VALUES(p_project,actor,p_kind,p_a,p_b,p_evidence) RETURNING id INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION private.store_quote_comparison(uuid,text,uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.save_internal_quote_comparison(p_project uuid,p_a uuid,p_b uuid,p_scope_confirmed boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE source jsonb; evidence jsonb; result uuid; mismatch integer; dup integer; a_count integer; b_count integer; vat_ok boolean; scope_ok boolean; comparable boolean; missing_a jsonb; missing_b jsonb; questions text[];
BEGIN
 source:=public.compare_owned_quotes(p_project,p_a,p_b);
 WITH a AS (SELECT lower(btrim(name)) n,category c,lower(btrim(unit)) u,quantity q FROM public.quote_line_items WHERE quote_id=p_a),
 b AS (SELECT lower(btrim(name)) n,category c,lower(btrim(unit)) u,quantity q FROM public.quote_line_items WHERE quote_id=p_b)
 SELECT (SELECT count(*) FROM (SELECT * FROM a EXCEPT SELECT * FROM b)d)+(SELECT count(*) FROM (SELECT * FROM b EXCEPT SELECT * FROM a)d),
 (SELECT count(*) FROM (SELECT n,c,u,q FROM a GROUP BY 1,2,3,4 HAVING count(*)>1)d)+(SELECT count(*) FROM (SELECT n,c,u,q FROM b GROUP BY 1,2,3,4 HAVING count(*)>1)d),
 (SELECT count(*) FROM a),(SELECT count(*) FROM b) INTO mismatch,dup,a_count,b_count;
 SELECT bool_and(amount_ok) INTO vat_ok FROM (
 SELECT q.id, coalesce(sum(i.line_total_eur),0)=q.total_eur AND coalesce(bool_and(i.vat_rate_percent IS NOT NULL AND i.price_includes_vat IS NOT NULL AND i.vat_rate_percent IN(0,5,13,25) AND i.quantity>0 AND i.unit_price_eur>=0 AND round(i.quantity*i.unit_price_eur*(CASE WHEN i.price_includes_vat THEN 1 ELSE 1+i.vat_rate_percent/100 END),2)=i.line_total_eur),false) AND count(i.id)>0 amount_ok
 FROM public.quotes q LEFT JOIN public.quote_line_items i ON i.quote_id=q.id WHERE q.id IN(p_a,p_b) GROUP BY q.id,q.total_eur) x;
 WITH a AS (SELECT lower(btrim(name)) n,category c,lower(btrim(unit)) u,quantity q,
  btrim(name)||' · '||quantity||' '||btrim(unit)||' · '||category label FROM public.quote_line_items WHERE quote_id=p_a),
 b AS (SELECT lower(btrim(name)) n,category c,lower(btrim(unit)) u,quantity q,
  btrim(name)||' · '||quantity||' '||btrim(unit)||' · '||category label FROM public.quote_line_items WHERE quote_id=p_b)
 SELECT coalesce((SELECT jsonb_agg(DISTINCT b.label ORDER BY b.label) FROM b WHERE NOT EXISTS(SELECT 1 FROM a WHERE (a.n,a.c,a.u,a.q)=(b.n,b.c,b.u,b.q))),'[]'::jsonb),
 coalesce((SELECT jsonb_agg(DISTINCT a.label ORDER BY a.label) FROM a WHERE NOT EXISTS(SELECT 1 FROM b WHERE (a.n,a.c,a.u,a.q)=(b.n,b.c,b.u,b.q))),'[]'::jsonb)
 INTO missing_a,missing_b;
 scope_ok:=mismatch=0 AND dup=0 AND a_count=b_count AND a_count>0;
 comparable:=scope_ok AND coalesce(vat_ok,false) AND coalesce(p_scope_confirmed,false);
 questions:=ARRAY['Koji radovi i troškovi nisu uključeni u ovu cijenu (priprema, hidroizolacija, odvoz ili završni radovi)?','Možete li odvojeno navesti cijenu rada, vrstu i količinu materijala te tko nabavlja opremu?','Koji su rokovi, jamstvo i uvjeti plaćanja, te kako se unaprijed odobravaju dodatni radovi?'];
 IF mismatch>0 OR dup>0 OR a_count=0 OR b_count=0 THEN questions:=questions||ARRAY['Možete li dostaviti razrađen troškovnik i razjasniti stavke bez parnjaka ili duplikate?']; END IF;
 IF NOT coalesce(vat_ok,false) THEN questions:=questions||ARRAY['Koji je konačni iznos s PDV-om, koje stope vrijede i zašto se zbrojevi eventualno razlikuju?']; END IF;
 IF NOT coalesce(p_scope_confirmed,false) THEN questions:=questions||ARRAY['Možete li potvrditi cjelovit opseg, materijal, rokove i uvjete u pisanom obliku?']; END IF;
 evidence:=jsonb_build_object('quotes',source,'scope_matches',scope_ok,
 'scope_confirmed',coalesce(p_scope_confirmed,false),'totals_match',coalesce(vat_ok,false),'unmatched',mismatch,'duplicate_count',dup,
 'missing_a',missing_a,'missing_b',missing_b,'questions',to_jsonb(questions),'comparable',comparable,
 'price_difference',CASE WHEN comparable THEN abs((source->0->>'total')::numeric-(source->1->>'total')::numeric) ELSE NULL END);
 result:=private.store_quote_comparison(p_project,'internal',p_a,p_b,evidence);
 RETURN evidence||jsonb_build_object('saved_id',result);
END $$;
CREATE FUNCTION public.save_external_quote_comparison(p_project uuid,p_a uuid,p_b uuid,p_lines_a jsonb,p_lines_b jsonb,p_totals_gross_confirmed boolean,p_scope_confirmed boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE evidence jsonb; result uuid;
BEGIN
 evidence:=public.compare_external_quotes(p_project,p_a,p_b,p_lines_a,p_lines_b,p_totals_gross_confirmed,p_scope_confirmed);
 -- Keep only validated fields, not arbitrary supplied JSON keys.
 evidence:=evidence||jsonb_build_object('lines_a',(SELECT jsonb_agg(to_jsonb(x)) FROM jsonb_to_recordset(p_lines_a) x(name text,unit text,quantity numeric,scope text,material text,amount numeric,vat_mode text,vat_rate numeric)),
 'lines_b',(SELECT jsonb_agg(to_jsonb(x)) FROM jsonb_to_recordset(p_lines_b) x(name text,unit text,quantity numeric,scope text,material text,amount numeric,vat_mode text,vat_rate numeric)));
 result:=private.store_quote_comparison(p_project,'external',p_a,p_b,evidence);
 RETURN evidence||jsonb_build_object('saved_id',result);
END $$;
CREATE FUNCTION public.premium_saved_comparison_report(p_comparison uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.client_subscriptions WHERE client_id=auth.uid() AND plan='premium' AND status='active' AND current_period_end>statement_timestamp())
 THEN RAISE EXCEPTION 'Izvoz zahtijeva aktivan Premium.' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('id',s.id,'source_kind',s.source_kind,'created_at',s.created_at,'project_title',p.title,'quote_a',s.quote_a,'quote_b',s.quote_b,'evidence',s.evidence)
 INTO result FROM public.saved_quote_comparisons s JOIN public.projects p ON p.id=s.project_id WHERE s.id=p_comparison AND s.client_id=auth.uid() AND p.client_id=auth.uid();
 IF result IS NULL THEN RAISE EXCEPTION 'Nalaz nije dostupan.' USING ERRCODE='42501'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_internal_quote_comparison(uuid,uuid,uuid,boolean),public.save_external_quote_comparison(uuid,uuid,uuid,jsonb,jsonb,boolean,boolean),public.premium_saved_comparison_report(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_internal_quote_comparison(uuid,uuid,uuid,boolean),public.save_external_quote_comparison(uuid,uuid,uuid,jsonb,jsonb,boolean,boolean),public.premium_saved_comparison_report(uuid) TO authenticated;
COMMIT;
