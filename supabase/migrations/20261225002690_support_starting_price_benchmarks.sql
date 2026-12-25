ALTER TABLE public.price_benchmarks
ADD COLUMN IF NOT EXISTS price_is_floor boolean NOT NULL DEFAULT false;

-- "Od" prices are lower bounds, not closed ranges. Preserve that meaning.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,'m²','Pula',v.price,v.price,v.is_floor,v.scope,
 v.includes,v.excludes,v.source_name,v.source_url,'contractor_price_list',
 DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Keramičarski radovi','Postavljanje keramičkih pločica – početna cijena',30.00,true,
  'Početna cijena iz lokalnog cjenika (od 30 €/m²); gornja cijena nije objavljena. Provjeriti format, pripremu i materijal.',
  ARRAY['Rad polaganja pločica prema dogovorenom opsegu'],ARRAY['Materijal i dodatni radovi ako nisu navedeni'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga'),
 ('Keramičarski radovi','Postava keramike – početna cijena',35.00,true,
  'Početna cijena lokalnog izvođača (od 35 €/m²), izričito bez PDV-a. Gornja cijena nije objavljena.',
  ARRAY['Rad postavljanja keramike'],ARRAY['PDV','Materijal ako nije naveden'],
  'Tecton','https://tecton.hr/keramika-pula')
) AS v(category,item_name,price,is_floor,scope,includes,excludes,source_name,source_url)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Pula' AND b.source_url=v.source_url AND b.item_name=v.item_name
);