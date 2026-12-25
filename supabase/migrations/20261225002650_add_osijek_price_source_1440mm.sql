INSERT INTO public.price_sources (source_name, source_url, active)
VALUES (
  '1440MM – Osijek (lokalni izvođač; orijentacijski rasponi)',
  'https://www.1440mm.hr/cijene-radova-osijek.html',
  true
)
ON CONFLICT (source_url) DO UPDATE
SET source_name = EXCLUDED.source_name,
    active = true,
    updated_at = now();