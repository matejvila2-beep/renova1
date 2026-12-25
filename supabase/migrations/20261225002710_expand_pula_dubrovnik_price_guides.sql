-- Expand verified local price references for Pula and Dubrovnik.
-- All published "from" prices are stored as floors, never as closed ranges.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,v.region,v.price,v.price,true,
 v.scope,v.includes,v.excludes,v.source_name,v.source_url,v.source_type,
 DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Pula','Vodoinstalaterski radovi','Vodoinstalaterski popravci – početna satnica','sat',40.00,
  'Objavljena početna satnica za manje popravke; konačna cijena ovisi o zahvatu i dolasku.',
  ARRAY['Rad vodoinstalatera'],ARRAY['Materijal i mogući dolazak nisu specificirani'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list'),
 ('Pula','Elektroinstalacije','Manji električarski radovi – početna satnica','sat',40.00,
  'Objavljena početna satnica za manje električarske radove; veći zahvati zahtijevaju zasebnu ponudu.',
  ARRAY['Rad električara'],ARRAY['Materijal i mogući dolazak nisu specificirani'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list'),
 ('Pula','Suha gradnja','Knauf i gips-kartonski radovi – početna cijena','m²',28.00,
  'Objavljena početna cijena; sastav zida/stropa i materijal nisu razrađeni na cjeniku.',
  ARRAY['Knauf/gips-kartonski radovi prema dogovoru'],ARRAY['Opseg, konstrukcija i materijal nisu specificirani'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list'),
 ('Pula','Soboslikarski radovi','Bojanje zidova u dva sloja – početna cijena','m²',6.00,
  'Objavljena početna cijena za bojanje zidova u dva sloja; priprema podloge nije navedena.',
  ARRAY['Bojanje zidova u dva sloja'],ARRAY['Priprema podloge i materijal nisu specificirani'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list'),
 ('Pula','Podopolagački radovi','Postavljanje laminata s lajsnama – početna cijena','m²',12.00,
  'Objavljena početna cijena za postavljanje laminata s lajsnama.',
  ARRAY['Postavljanje laminata','Postavljanje lajsni'],ARRAY['Laminat i priprema podloge nisu specificirani'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list'),
 ('Pula','Demontažni radovi','Rušenje i demontaža – početna satnica po radniku','sat',30.00,
  'Objavljena početna satnica po radniku za rušenje i demontažu.',
  ARRAY['Rad jednog radnika'],ARRAY['Odvoz i zbrinjavanje otpada nisu uključeni u opis'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list'),
 ('Pula','Odvoz otpada','Odvoz građevinskog otpada – početna cijena','projekt',50.00,
  'Objavljena početna cijena po kubičnom metru; uvjeti utovara i pristupa nisu specificirani.',
  ARRAY['Odvoz građevinskog otpada'],ARRAY['Dodatni utovar ili posebni uvjeti nisu specificirani'],
  'Majstor Pula','https://majstor-pula.com/cjenik-usluga','contractor_price_list')
) AS v(region,category,item_name,unit,price,scope,includes,excludes,source_name,source_url,source_type)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region=v.region AND b.source_url=v.source_url AND b.item_name=v.item_name
);

-- Dubrovnik: extra itemized rates from the local report citing Trebam.hr.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Dubrovnik',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'JUGinfo / Trebam.hr',
 'https://juginfo.hr/najnovije/2026/09/28/koliko-danas-kosta-mestar-u-dubrovniku-keramicar-30-eura-po-kvadratu-a-vodoinstalater-za-intervenciju-ne-pitaj/',
 'published_estimate',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Vodoinstalaterski radovi','Izmjena postojećih vodovodnih instalacija – objavljeni raspon','m²',25.00,56.00,
  'Lokalno objavljeni raspon za izmjenu postojećih instalacija; opseg i materijal treba potvrditi u ponudi.',
  ARRAY['Izmjena postojećih vodovodnih instalacija'],ARRAY['Točan opseg i materijal nisu specificirani']),
 ('Vodoinstalaterski radovi','Montaža sanitarnog elementa – objavljeni raspon','kom',50.00,81.00,
  'Objavljeni raspon za montažu sanitarne opreme po elementu.',
  ARRAY['Montaža sanitarnog elementa'],ARRAY['Sanitarni element i dodatni instalacijski radovi nisu uključeni']),
 ('Vodoinstalaterski radovi','Odštopavanje odvoda – objavljeni raspon','projekt',69.00,100.00,
  'Objavljeni raspon za uslugu odštopavanja odvoda po intervenciji.',
  ARRAY['Intervencija odštopavanja odvoda'],ARRAY['Veći popravci i zamjena cijevi nisu uključeni']),
 ('Suha gradnja','Izrada spuštenog knauf stropa – objavljeni raspon','m²',14.00,23.00,
  'Lokalno objavljeni raspon za spušteni strop; izolacija i završna obrada mogu promijeniti cijenu.',
  ARRAY['Izrada spuštenog knauf stropa prema objavljenom opisu'],ARRAY['Izolacija i dodatna završna obrada nisu specificirane']),
 ('Suha gradnja','Oblaganje zida knauf pločama – objavljeni raspon','m²',13.00,19.00,
  'Lokalno objavljeni raspon za oblaganje zida knauf pločama.',
  ARRAY['Oblaganje zida knauf pločama'],ARRAY['Izolacija i dodatna završna obrada nisu specificirane']),
 ('Soboslikarski radovi','Bojanje fasade – objavljeni raspon','m²',5.00,7.50,
  'Lokalno objavljeni raspon za bojanje fasade; priprema podloge nije specificirana.',
  ARRAY['Bojanje fasade'],ARRAY['Priprema podloge i materijal nisu specificirani'])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Dubrovnik' AND b.source_url='https://juginfo.hr/najnovije/2026/09/28/koliko-danas-kosta-mestar-u-dubrovniku-keramicar-30-eura-po-kvadratu-a-vodoinstalater-za-intervenciju-ne-pitaj/'
 AND b.item_name=v.item_name
);