-- Add Karlovac-specific electrical price observations from a city service page.
INSERT INTO public.price_sources (source_name,source_url,active)
VALUES ('Majstori – električar Karlovac','https://majstori.majstoralata.hr/usluga/elektroinstalacije/karlovac',true)
ON CONFLICT (source_url) DO UPDATE SET source_name=EXCLUDED.source_name,active=true,updated_at=now();

INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Karlovac',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'Majstori – električar Karlovac',
 'https://majstori.majstoralata.hr/usluga/elektroinstalacije/karlovac',
 'published_estimate',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Elektroinstalacije','Sat rada električara – manji popravci i zahvati','sat',30.00,60.00,
  'Objavljeni okvirni raspon za sat rada električara u Karlovcu.',
  ARRAY['Rad električara'],ARRAY['Materijal i dolazak nisu specificirani']),
 ('Elektroinstalacije','Novo mjesto utičnice ili prekidača s razvodom','kom',25.00,45.00,
  'Objavljeni raspon po mjestu; izvor navodi rad s razvodom bez završne sanacije zida.',
  ARRAY['Rad na novom mjestu utičnice ili prekidača','Razvod'],ARRAY['Završna sanacija zida i materijal nisu specificirani']),
 ('Elektroinstalacije','Zamjena razvodnog ormara s osiguračima – rad i oprema','kom',300.00,800.00,
  'Objavljeni raspon za zamjenu razvodnog ormara s osiguračima, uključujući rad i opremu.',
  ARRAY['Rad električara','Oprema razvodnog ormara'],ARRAY['Dodatne preinake instalacija nisu specificirane']),
 ('Elektroinstalacije','Nove instalacije u stanu 60 m² – rad i materijal','projekt',3000.00,6000.00,
  'Paketna cijena za nove instalacije u stanu od 60 m²; rasvjetna tijela nisu uključena.',
  ARRAY['Rad električara','Materijal za instalacije'],ARRAY['Rasvjetna tijela'])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Karlovac'
 AND b.source_url='https://majstori.majstoralata.hr/usluga/elektroinstalacije/karlovac'
 AND b.item_name=v.item_name
);