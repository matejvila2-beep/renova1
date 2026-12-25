-- Add a second independently published Zagreb estimate without averaging it
-- into the existing contractor price list. Keep the sample explicitly low-confidence.
INSERT INTO public.price_sources (source_name, source_url, active)
VALUES (
  'Majstori – MajstorAlata (Zagreb, adaptacija stana)',
  'https://majstori.majstoralata.hr/usluga/adaptacija-stana/zagreb',
  true
)
ON CONFLICT (source_url) DO UPDATE
SET source_name = EXCLUDED.source_name,
    active = true,
    updated_at = now();

INSERT INTO public.price_benchmarks (
  category, item_name, unit, region, price_min_eur, price_max_eur,
  scope, includes, excludes, source_name, source_url, source_type,
  observed_on, confidence, sample_count, is_active
)
SELECT
  'Adaptacija stana',
  'Kompletna adaptacija stana – srednja klasa, rad i materijal',
  'm²',
  'Zagreb',
  500.00,
  900.00,
  'Okvirna procjena za kompletnu adaptaciju srednje klase, bez namještaja; cijena po m², konačna cijena ovisi o stanju instalacija, opremi i uvjetima objekta.',
  ARRAY['Rad','Građevinski materijal srednje klase'],
  ARRAY['Namještaj','Konačna izmjera i troškovnik izvođača'],
  'Majstori – MajstorAlata',
  'https://majstori.majstoralata.hr/usluga/adaptacija-stana/zagreb',
  'marketplace_data',
  DATE '2026-12-25',
  'low',
  1,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.price_benchmarks
  WHERE source_url = 'https://majstori.majstoralata.hr/usluga/adaptacija-stana/zagreb'
    AND region = 'Zagreb'
    AND item_name = 'Kompletna adaptacija stana – srednja klasa, rad i materijal'
);