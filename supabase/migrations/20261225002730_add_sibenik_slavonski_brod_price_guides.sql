-- Add locally published Šibenik trade rates and city-specific Slavonski Brod plumbing estimates.
INSERT INTO public.price_sources (source_name,source_url,active)
VALUES
 ('Keramičarske usluge Devald – Šibenik','https://keramicar-sibenik.com/',true),
 ('Fixer – vodoinstalacije Slavonski Brod','https://fixer.com.hr/cijene/vodoinstalacije-cijena-po-kvadratu-slavonski-brod',true)
ON CONFLICT (source_url) DO UPDATE SET source_name=EXCLUDED.source_name,active=true,updated_at=now();

INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Šibenik',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'Obrt Devald – Keramičarske usluge',
 'https://keramicar-sibenik.com/','contractor_price_list',
 DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Keramičarski radovi','Postavljanje keramike – Šibenik, informativna cijena','m²',25.00,25.00,
  'Informativna cijena izvođača za područje Šibenika; konačna cijena po dogovoru.',
  ARRAY['Polaganje zidne ili podne keramike'],ARRAY['Materijal nije izričito uključen']),
 ('Hidroizolacija','Hidroizolacija – izvođačev materijal uključen','m²',9.00,9.00,
  'Objavljena cijena za hidroizolaciju; izvor navodi da je izvođačev materijal uključen.',
  ARRAY['Rad hidroizolacije','Materijal izvođača'],ARRAY['Dodatna priprema podloge nije specificirana']),
 ('Keramičarski radovi','Fugiranje keramičkih pločica','m²',5.00,5.00,
  'Informativna cijena fugiranja; konačna cijena po dogovoru.',
  ARRAY['Fugiranje pločica'],ARRAY['Fuga/materijal nije posebno specificiran']),
 ('Soboslikarski radovi','Bojanje zidova – jedan sloj','m²',5.00,5.00,
  'Informativna cijena bojanja jednim slojem; konačna cijena po dogovoru.',
  ARRAY['Jedan sloj premaza'],ARRAY['Priprema podloge i boja nisu specificirane']),
 ('Soboslikarski radovi','Bojanje zidova – dva sloja','m²',8.00,8.00,
  'Informativna cijena bojanja s dva sloja; konačna cijena po dogovoru.',
  ARRAY['Dva sloja premaza'],ARRAY['Priprema podloge i boja nisu specificirane'])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Šibenik' AND b.source_url='https://keramicar-sibenik.com/' AND b.item_name=v.item_name
);

INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Slavonski Brod',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'Fixer.com.hr',
 'https://fixer.com.hr/cijene/vodoinstalacije-cijena-po-kvadratu-slavonski-brod',
 'published_estimate',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Vodoinstalaterski radovi','Postavljanje vodovodnih cijevi – objavljeni raspon','m²',30.00,50.00,
  'Informativni raspon za postavljanje vodovodnih cijevi u Slavonskom Brodu; opseg i materijal ovise o projektu.',
  ARRAY['Postavljanje vodovodnih cijevi'],ARRAY['Točan opseg i materijal nisu specificirani']),
 ('Vodoinstalaterski radovi','Instalacija sanitarnog uređaja – objavljeni raspon','kom',25.00,40.00,
  'Informativni raspon po jedinici sanitarnog uređaja.',
  ARRAY['Instalacija sanitarnog uređaja'],ARRAY['Sanitarni uređaj i dodatni materijal nisu specificirani']),
 ('Vodoinstalaterski radovi','Popravak cijevi – objavljena satnica','sat',20.00,35.00,
  'Informativni raspon po satu rada za popravak cijevi.',
  ARRAY['Rad vodoinstalatera'],ARRAY['Materijal i dolazak nisu specificirani']),
 ('Vodoinstalaterski radovi','Ugradnja sustava odvodnje – objavljeni raspon','m²',40.00,60.00,
  'Informativni raspon za ugradnju sustava odvodnje.',
  ARRAY['Radovi ugradnje sustava odvodnje'],ARRAY['Točan opseg i materijal nisu specificirani'])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Slavonski Brod'
 AND b.source_url='https://fixer.com.hr/cijene/vodoinstalacije-cijena-po-kvadratu-slavonski-brod'
 AND b.item_name=v.item_name
);