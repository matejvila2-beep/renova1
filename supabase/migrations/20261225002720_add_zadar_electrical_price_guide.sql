-- Add locally published Zadar electrical installation packages.
-- These are contractor-published indicative packages, not independent market averages.
INSERT INTO public.price_sources (source_name,source_url,active)
VALUES ('Električar Zadar – cjenik elektroinstalacija','https://elektricar-zadar.com/elektroinstalacije-zadar/',true)
ON CONFLICT (source_url) DO UPDATE SET source_name=EXCLUDED.source_name,active=true,updated_at=now();

INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,'projekt','Zadar',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'Električar Zadar',
 'https://elektricar-zadar.com/elektroinstalacije-zadar/',
 'contractor_price_list',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Elektroinstalacije','Kompletna nova elektroinstalacija stana 50–60 m² – rad i materijal',3500.00,5000.00,
  'Paketna cijena za stan 50–60 m². Izvor navodi rad i materijal srednje klase, mjerenje i izvedbu prema HRN HD 60364.',
  ARRAY['Rad električara','Materijal srednje klase','Mjerenje'],ARRAY['Premium materijali i dodatni sustavi nisu uključeni']),
 ('Elektroinstalacije','Kompletna nova elektroinstalacija stana 70–90 m² – rad i materijal',4500.00,6500.00,
  'Paketna cijena za stan 70–90 m². Izvor navodi rad i materijal srednje klase, mjerenje i izvedbu prema HRN HD 60364.',
  ARRAY['Rad električara','Materijal srednje klase','Mjerenje'],ARRAY['Premium materijali i dodatni sustavi nisu uključeni']),
 ('Elektroinstalacije','Kompletna nova elektroinstalacija kuće 100–130 m² – rad i materijal',6500.00,9500.00,
  'Paketna cijena za kuću 100–130 m². Izvor navodi rad i materijal srednje klase, mjerenje i izvedbu prema HRN HD 60364.',
  ARRAY['Rad električara','Materijal srednje klase','Mjerenje'],ARRAY['Premium materijali i dodatni sustavi nisu uključeni'])
) AS v(category,item_name,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Zadar' AND b.source_url='https://elektricar-zadar.com/elektroinstalacije-zadar/'
 AND b.item_name=v.item_name
);