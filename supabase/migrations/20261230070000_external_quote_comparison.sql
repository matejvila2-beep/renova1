BEGIN;
CREATE FUNCTION public.compare_external_quotes(p_project uuid,p_quote_a uuid,p_quote_b uuid,p_lines_a jsonb,p_lines_b jsonb,p_totals_gross_confirmed boolean,p_scope_confirmed boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE total_a numeric; total_b numeric; gross_a numeric; gross_b numeric; unmatched integer; duplicate_count integer; counts_a int; counts_b int; missing_a jsonb; missing_b jsonb; questions text[]; scope_ok boolean; totals_ok boolean; comparable boolean;
BEGIN
 IF auth.uid() IS NULL OR p_quote_a IS NULL OR p_quote_b IS NULL OR p_quote_a=p_quote_b
 OR NOT EXISTS(SELECT 1 FROM public.projects WHERE id=p_project AND client_id=auth.uid())
 OR NOT EXISTS(SELECT 1 FROM public.client_subscriptions WHERE client_id=auth.uid() AND plan='premium' AND status='active' AND current_period_end>statement_timestamp())
 THEN RAISE EXCEPTION 'Usporedba nije dostupna za ovaj račun.' USING ERRCODE='42501'; END IF;
 SELECT total_eur INTO total_a FROM public.external_quotes WHERE id=p_quote_a AND project_id=p_project AND client_id=auth.uid();
 SELECT total_eur INTO total_b FROM public.external_quotes WHERE id=p_quote_b AND project_id=p_project AND client_id=auth.uid();
 IF total_a IS NULL OR total_b IS NULL THEN RAISE EXCEPTION 'Odaberi dvije vlastite vanjske ponude istog projekta.' USING ERRCODE='23514'; END IF;
 IF jsonb_typeof(p_lines_a) IS DISTINCT FROM 'array' OR jsonb_typeof(p_lines_b) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Stavke moraju biti popis.' USING ERRCODE='23514'; END IF;
 counts_a:=jsonb_array_length(p_lines_a); counts_b:=jsonb_array_length(p_lines_b);
 IF counts_a NOT BETWEEN 1 AND 20 OR counts_b NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'Unesi od 1 do 20 stavki po ponudi.' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lines_a||p_lines_b) x WHERE jsonb_typeof(x) IS DISTINCT FROM 'object') THEN
 RAISE EXCEPTION 'Stavke moraju biti strukturirani zapisi.' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_lines_a||p_lines_b) x(name text,unit text,quantity numeric,scope text,material text,amount numeric,vat_mode text,vat_rate numeric)
  WHERE name IS NULL OR length(btrim(name)) NOT BETWEEN 2 AND 120 OR unit IS NULL OR length(btrim(unit)) NOT BETWEEN 1 AND 12
  OR quantity IS NULL OR quantity<=0 OR quantity>1000000 OR scale(quantity)>3
  OR scope IS NULL OR length(btrim(scope)) NOT BETWEEN 2 AND 300
  OR material IS NULL OR material NOT IN ('included','excluded','unknown')
  OR amount IS NULL OR amount<0 OR amount>100000000 OR scale(amount)>2
  OR vat_mode IS NULL OR vat_mode NOT IN ('gross','net','unknown')
  OR (vat_mode='net' AND (vat_rate IS NULL OR vat_rate NOT IN (0,5,13,25))) OR (vat_rate IS NOT NULL AND vat_rate NOT IN (0,5,13,25))) THEN RAISE EXCEPTION 'Provjeri količine, opseg, materijal, iznose i PDV stavki.' USING ERRCODE='23514'; END IF;
 SELECT CASE WHEN bool_and(vat_mode<>'unknown') THEN sum(CASE WHEN vat_mode='net' THEN round(amount*(1+vat_rate/100),2) ELSE amount END) END
 INTO gross_a FROM jsonb_to_recordset(p_lines_a) x(amount numeric,vat_mode text,vat_rate numeric);
 SELECT CASE WHEN bool_and(vat_mode<>'unknown') THEN sum(CASE WHEN vat_mode='net' THEN round(amount*(1+vat_rate/100),2) ELSE amount END) END
 INTO gross_b FROM jsonb_to_recordset(p_lines_b) x(amount numeric,vat_mode text,vat_rate numeric);
 WITH a AS (SELECT lower(btrim(name)) n,lower(btrim(unit)) u,quantity q,lower(btrim(scope)) s,material m FROM jsonb_to_recordset(p_lines_a) x(name text,unit text,quantity numeric,scope text,material text)),
 b AS (SELECT lower(btrim(name)) n,lower(btrim(unit)) u,quantity q,lower(btrim(scope)) s,material m FROM jsonb_to_recordset(p_lines_b) x(name text,unit text,quantity numeric,scope text,material text))
 SELECT (SELECT count(*) FROM (SELECT n,u,q,s,m FROM a EXCEPT SELECT n,u,q,s,m FROM b) d)+(SELECT count(*) FROM (SELECT n,u,q,s,m FROM b EXCEPT SELECT n,u,q,s,m FROM a) d),
 (SELECT count(*) FROM (SELECT n,u,q,s,m FROM a GROUP BY 1,2,3,4,5 HAVING count(*)>1) d)+(SELECT count(*) FROM (SELECT n,u,q,s,m FROM b GROUP BY 1,2,3,4,5 HAVING count(*)>1) d)
 INTO unmatched,duplicate_count;
 WITH a AS (SELECT lower(btrim(name)) n,lower(btrim(unit)) u,quantity q,lower(btrim(scope)) s,material m,
   btrim(name)||' · '||quantity||' '||btrim(unit)||' · '||btrim(scope)||' · materijal: '||CASE material WHEN 'included' THEN 'uključen' WHEN 'excluded' THEN 'nije uključen' ELSE 'nejasno' END label
   FROM jsonb_to_recordset(p_lines_a) x(name text,unit text,quantity numeric,scope text,material text)),
 b AS (SELECT lower(btrim(name)) n,lower(btrim(unit)) u,quantity q,lower(btrim(scope)) s,material m,
   btrim(name)||' · '||quantity||' '||btrim(unit)||' · '||btrim(scope)||' · materijal: '||CASE material WHEN 'included' THEN 'uključen' WHEN 'excluded' THEN 'nije uključen' ELSE 'nejasno' END label
   FROM jsonb_to_recordset(p_lines_b) x(name text,unit text,quantity numeric,scope text,material text))
 SELECT coalesce((SELECT jsonb_agg(DISTINCT b.label ORDER BY b.label) FROM b WHERE NOT EXISTS(SELECT 1 FROM a WHERE (a.n,a.u,a.q,a.s,a.m)=(b.n,b.u,b.q,b.s,b.m))),'[]'::jsonb),
 coalesce((SELECT jsonb_agg(DISTINCT a.label ORDER BY a.label) FROM a WHERE NOT EXISTS(SELECT 1 FROM b WHERE (a.n,a.u,a.q,a.s,a.m)=(b.n,b.u,b.q,b.s,b.m))),'[]'::jsonb)
 INTO missing_a,missing_b;
 scope_ok:=unmatched=0 AND duplicate_count=0 AND counts_a=counts_b AND NOT EXISTS(SELECT 1 FROM jsonb_to_recordset(p_lines_a||p_lines_b) x(material text) WHERE material='unknown');
 totals_ok:=coalesce(p_totals_gross_confirmed,false) AND gross_a IS NOT NULL AND gross_b IS NOT NULL AND gross_a=total_a AND gross_b=total_b;
 comparable:=scope_ok AND totals_ok AND coalesce(p_scope_confirmed,false);
 questions:=ARRAY['Koji radovi i troškovi nisu uključeni u ovu cijenu (priprema, hidroizolacija, odvoz ili završni radovi)?','Možete li odvojeno navesti cijenu rada, vrstu i količinu materijala te tko nabavlja opremu?','Koji su rokovi, jamstvo i uvjeti plaćanja, te kako se unaprijed odobravaju dodatni radovi?'];
 IF unmatched>0 OR duplicate_count>0 THEN questions:=questions||ARRAY['Jesu li navedene stavke bez parnjaka uključene drugdje i je li ijedna stavka dvaput obračunata?']; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_lines_a||p_lines_b) x(material text) WHERE material='unknown') THEN questions:=questions||ARRAY['Je li materijal uključen u cijenu svake nejasne stavke ili se plaća zasebno?']; END IF;
 IF NOT totals_ok THEN questions:=questions||ARRAY['Koji je konačni iznos s PDV-om, koje stope vrijede i zašto se zbrojevi eventualno razlikuju?']; END IF;
 IF NOT coalesce(p_scope_confirmed,false) THEN questions:=questions||ARRAY['Možete li potvrditi cjelovit opseg, materijal, rokove i uvjete u pisanom obliku?']; END IF;
 RETURN jsonb_build_object('total_a',total_a,'total_b',total_b,'gross_a',gross_a,'gross_b',gross_b,'unmatched',unmatched,'duplicate_count',duplicate_count,
  'scope_matches',scope_ok,'scope_confirmed',coalesce(p_scope_confirmed,false),'totals_match',totals_ok,'manual_only',true,
  'missing_a',missing_a,'missing_b',missing_b,'questions',to_jsonb(questions),'comparable',comparable,'price_difference',CASE WHEN comparable THEN abs(gross_a-gross_b) ELSE NULL END);

END $$;
REVOKE ALL ON FUNCTION public.compare_external_quotes(uuid,uuid,uuid,jsonb,jsonb,boolean,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.compare_external_quotes(uuid,uuid,uuid,jsonb,jsonb,boolean,boolean) TO authenticated;
COMMIT;
