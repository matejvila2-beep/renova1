INSERT INTO public.price_sources (source_name, source_url, active)
VALUES (
  'Adaptacije Rudi – Zagreb (keramičarski cjenik)',
  'https://www.adaptacije-rudi.org/cijena/',
  true
)
ON CONFLICT (source_url) DO UPDATE
SET source_name = EXCLUDED.source_name, active = true, updated_at = now();

INSERT INTO public.price_benchmarks (
  category,item_name,unit,region,price_min_eur,price_max_eur,scope,
  includes,excludes,source_name,source_url,source_type,observed_on,
  confidence,sample_count,is_active
)
SELECT
  'Keramičarski radovi',
  'Postavljanje standardnih pločica 20–30 cm – samo rad',
  'm²','Zagreb',25.00,35.00,
  'Cjenik izvođača iz Zagreba; odnosi se na polaganje standardnih pločica dimenzija 20–30 cm. Usporediti samo s ponudama istog formata i opsega.',
  ARRAY['Rad polaganja standardnih pločica'],
  ARRAY['Pločice','Ljepilo i ostali materijal','Dodatni radovi koji nisu navedeni u stavci'],
  'Adaptacije Rudi d.o.o.',
  'https://www.adaptacije-rudi.org/cijena/',
  'contractor_price_list',
  DATE '2026-12-25','low',1,true
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks
 WHERE source_url='https://www.adaptacije-rudi.org/cijena/'
 AND region='Zagreb'
 AND item_name='Postavljanje standardnih pločica 20–30 cm – samo rad'
);