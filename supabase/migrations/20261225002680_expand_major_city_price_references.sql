-- Register verified city-specific price references for the eight priority cities.
INSERT INTO public.price_sources (source_name, source_url, active)
VALUES
 ('ID LUX – Osijek (adaptacija stana i kupaonice)','https://id-lux.com/adaptacija-stana-osijek/',true),
 ('Majstori – Slavonski Brod (adaptacija stana)','https://majstori.majstoralata.hr/usluga/adaptacija-stana/slavonski-brod',true),
 ('JUGinfo – Dubrovnik (pregled lokalnih cijena)','https://juginfo.hr/najnovije/2026/09/28/koliko-danas-kosta-mestar-u-dubrovniku-keramicar-30-eura-po-kvadratu-a-vodoinstalater-za-intervenciju-ne-pitaj/',true),
 ('Fixer – Zadar (keramičarski radovi)','https://fixer.com.hr/cijene/cijena-keramicara-po-kvadratu-zadar',true),
 ('Majstor Pula – cjenik usluga','https://majstor-pula.com/cjenik-usluga',true),
 ('Tecton – keramika Pula','https://tecton.hr/keramika-pula',true)
ON CONFLICT (source_url) DO UPDATE
SET source_name=EXCLUDED.source_name, active=true, updated_at=now();

-- Osijek: independent itemized estimate by a local renovation contractor.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,
 source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,v.region,v.min_price,v.max_price,v.scope,v.includes,v.excludes,
 v.source_name,v.source_url,v.source_type,DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Adaptacija stana','Kompletna adaptacija stana – kompletna razina, rad i materijal','m²','Osijek',450.00,800.00,
  'Objavljena okvirna cijena lokalnog izvođača; bez PDV-a prema izvoru. Stanje instalacija, oprema i stvarni opseg mogu bitno promijeniti cijenu.',
  ARRAY['Radovi i materijal prema odabranom opsegu'],ARRAY['PDV','Namještaj i oprema ako nisu posebno navedeni'],
  'ID LUX','https://id-lux.com/adaptacija-stana-osijek/','published_estimate'),
 ('Keramičarski radovi','Podna keramika – samo rad','m²','Osijek',18.00,32.00,
  'Okvirna cijena polaganja podne keramike prema lokalnom izvođaču; usporediti format pločica, pripremu i PDV.',
  ARRAY['Rad polaganja podne keramike'],ARRAY['Pločice i potrošni materijal ako nisu navedeni'],
  'ID LUX','https://id-lux.com/adaptacija-stana-osijek/','published_estimate')
) AS v(category,item_name,unit,region,min_price,max_price,scope,includes,excludes,source_name,source_url,source_type)
WHERE NOT EXISTS (SELECT 1 FROM public.price_benchmarks b WHERE b.region=v.region AND b.item_name=v.item_name AND b.source_url=v.source_url);

-- Slavonski Brod: marketplace estimate, VAT included, medium-grade full renovation.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,
 source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT 'Adaptacija stana','Kompletna adaptacija stana – srednja klasa, rad i materijal','m²','Slavonski Brod',500.00,900.00,
 'Okvirna marketplace procjena za srednju klasu; izvor navodi PDV uključen. Ne predstavlja ponudu određenog izvođača.',
 ARRAY['Rad','Materijal srednje klase'],ARRAY['Namještaj'],
 'Majstori – MajstorAlata','https://majstori.majstoralata.hr/usluga/adaptacija-stana/slavonski-brod',
 'marketplace_data',DATE '2026-12-25','low',1,true
WHERE NOT EXISTS (SELECT 1 FROM public.price_benchmarks WHERE region='Slavonski Brod' AND source_url='https://majstori.majstoralata.hr/usluga/adaptacija-stana/slavonski-brod');

-- Zadar: published marketplace range; inclusion of materials/PDV is not specified.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,
 source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT 'Keramičarski radovi','Keramičarski radovi – opći raspon, opseg nije specificiran','m²','Zadar',25.00,50.00,
 'Lokalna objavljena okvirna procjena. Izvor ne razdvaja pouzdano rad, materijal i PDV; ne uspoređivati izravno s cijenama samo za rad.',
 ARRAY[]::text[],ARRAY['Materijal i PDV nisu specificirani u izvoru'],
 'Fixer.com.hr','https://fixer.com.hr/cijene/cijena-keramicara-po-kvadratu-zadar',
 'marketplace_data',DATE '2026-12-25','low',1,true
WHERE NOT EXISTS (SELECT 1 FROM public.price_benchmarks WHERE region='Zadar' AND source_url='https://fixer.com.hr/cijene/cijena-keramicara-po-kvadratu-zadar');

-- Dubrovnik: local reporting of Trebam.hr marketplace ranges. Keep each trade separate.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,
 source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Dubrovnik',v.min_price,v.max_price,v.scope,
 v.includes,v.excludes,'JUGinfo / Trebam.hr',
 'https://juginfo.hr/najnovije/2026/09/28/koliko-danas-kosta-mestar-u-dubrovniku-keramicar-30-eura-po-kvadratu-a-vodoinstalater-za-intervenciju-ne-pitaj/',
 'marketplace_data',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Keramičarski radovi','Postavljanje i fugiranje keramičkih pločica – objavljeni raspon','m²',15.00,28.00,
  'Raspon Trebam.hr za Dubrovnik prenesen u lokalnom novinskom pregledu. Nije specificirano jesu li uključeni materijal i PDV.',
  ARRAY['Postavljanje i fugiranje prema objavljenom opisu'],ARRAY['Materijal i PDV nisu specificirani']),
 ('Vodoinstalaterski radovi','Vodovodne instalacije – objavljeni raspon','m²',25.00,44.00,
  'Raspon Trebam.hr za Dubrovnik prenesen u lokalnom novinskom pregledu; opseg instalacije i materijal nisu specificirani.',
  ARRAY['Vodovodne instalacije prema objavljenom opisu'],ARRAY['Materijal i PDV nisu specificirani']),
 ('Elektroinstalacije','Izrada elektroinstalacija – objavljeni raspon','m²',10.00,30.00,
  'Raspon Trebam.hr za Dubrovnik prenesen u lokalnom novinskom pregledu; opseg, materijal i PDV nisu specificirani.',
  ARRAY['Elektroinstalacije prema objavljenom opisu'],ARRAY['Materijal i PDV nisu specificirani']),
 ('Suha gradnja','Knauf pregradni zidovi – objavljeni raspon','m²',16.00,24.00,
  'Raspon za pregradne zidove na dubrovačkom području prenesen u lokalnom novinskom pregledu; sastav zida i materijal nisu specificirani.',
  ARRAY['Pregradni zid prema objavljenom opisu'],ARRAY['Materijal i PDV nisu specificirani']),
 ('Soboslikarski radovi','Bojanje zidova – objavljeni raspon','m²',2.50,5.00,
  'Raspon Trebam.hr za Dubrovnik prenesen u lokalnom novinskom pregledu. Priprema podloge i materijal nisu specificirani.',
  ARRAY['Bojanje zidova prema objavljenom opisu'],ARRAY['Priprema podloge, materijal i PDV nisu specificirani'])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Dubrovnik' AND b.source_url='https://juginfo.hr/najnovije/2026/09/28/koliko-danas-kosta-mestar-u-dubrovniku-keramicar-30-eura-po-kvadratu-a-vodoinstalater-za-intervenciju-ne-pitaj/'
 AND b.item_name=v.item_name
);

-- Add missing comparable work types from the three local ceramic contractor price lists.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,
 source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,'m²',v.region,v.min_price,v.max_price,v.scope,
 v.includes,v.excludes,v.source_name,v.source_url,'contractor_price_list',
 DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Osijek','Keramičarski radovi','Postavljanje velikog formata pločica 60×120 cm i više',32.00,45.00,'Rad bez materijala; veći formati zahtijevaju dodatnu preciznost.',ARRAY['Rad'],ARRAY['Materijal i PDV ako nisu uključeni'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Osijek','Keramičarski radovi','Hidroizolacija premaz u dva sloja s trakama',15.00,22.00,'Rad prema lokalnom cjeniku; provjeriti je li materijal uključen.',ARRAY['Izvedba hidroizolacije'],ARRAY['Materijal nije jasno razdvojen'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Osijek','Keramičarski radovi','Rušenje stare keramike bez odvoza šute',8.00,14.00,'Rad bez odvoza građevinskog otpada.',ARRAY['Rušenje keramike'],ARRAY['Odvoz šute'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Osijek','Keramičarski radovi','Fugiranje i sanacija fuga',10.00,16.00,'Vađenje stare i izvedba nove fuge prema cjeniku.',ARRAY['Rad fugiranja'],ARRAY['Materijal nije specificiran'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Osijek','Keramičarski radovi','Izravnavanje podloge samorazlijevajućom masom',10.00,18.00,'Cijena po m² prema lokalnom cjeniku.',ARRAY['Izravnavanje podloge'],ARRAY['Materijal nije specificiran'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Rijeka','Keramičarski radovi','Postavljanje velikog formata pločica 60×120 cm i više',32.00,45.00,'Rad bez materijala prema lokalnom cjeniku.',ARRAY['Rad'],ARRAY['Materijal i PDV ako nisu uključeni'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Rijeka','Keramičarski radovi','Hidroizolacija premaz u dva sloja s trakama',15.00,22.00,'Rad prema lokalnom cjeniku; provjeriti je li materijal uključen.',ARRAY['Izvedba hidroizolacije'],ARRAY['Materijal nije jasno razdvojen'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Rijeka','Keramičarski radovi','Rušenje stare keramike bez odvoza šute',8.00,14.00,'Rad bez odvoza građevinskog otpada.',ARRAY['Rušenje keramike'],ARRAY['Odvoz šute'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Rijeka','Keramičarski radovi','Fugiranje i sanacija fuga',10.00,16.00,'Vađenje stare i izvedba nove fuge prema cjeniku.',ARRAY['Rad fugiranja'],ARRAY['Materijal nije specificiran'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Rijeka','Keramičarski radovi','Izravnavanje podloge samorazlijevajućom masom',10.00,18.00,'Cijena po m² prema lokalnom cjeniku.',ARRAY['Izravnavanje podloge'],ARRAY['Materijal nije specificiran'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Split','Keramičarski radovi','Postavljanje velikog formata pločica 60×120 cm i više',32.00,45.00,'Rad bez materijala prema lokalnom cjeniku.',ARRAY['Rad'],ARRAY['Materijal i PDV ako nisu uključeni'],'Keramičar Split','https://keramicar-split.com/cjenik.html'),
 ('Split','Keramičarski radovi','Hidroizolacija premaz u dva sloja s trakama',15.00,22.00,'Rad prema lokalnom cjeniku; provjeriti je li materijal uključen.',ARRAY['Izvedba hidroizolacije'],ARRAY['Materijal nije jasno razdvojen'],'Keramičar Split','https://keramicar-split.com/cjenik.html'),
 ('Split','Keramičarski radovi','Rušenje stare keramike bez odvoza šute',8.00,14.00,'Rad bez odvoza građevinskog otpada.',ARRAY['Rušenje keramike'],ARRAY['Odvoz šute'],'Keramičar Split','https://keramicar-split.com/cjenik.html'),
 ('Split','Keramičarski radovi','Fugiranje i sanacija fuga',10.00,16.00,'Vađenje stare i izvedba nove fuge prema cjeniku.',ARRAY['Rad fugiranja'],ARRAY['Materijal nije specificiran'],'Keramičar Split','https://keramicar-split.com/cjenik.html'),
 ('Split','Keramičarski radovi','Izravnavanje podloge samorazlijevajućom masom',10.00,18.00,'Cijena po m² prema lokalnom cjeniku.',ARRAY['Izravnavanje podloge'],ARRAY['Materijal nije specificiran'],'Keramičar Split','https://keramicar-split.com/cjenik.html')
) AS v(region,category,item_name,min_price,max_price,scope,includes,excludes,source_name,source_url)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region=v.region AND b.source_url=v.source_url AND b.item_name=v.item_name
);

-- Additional Zagreb work types from the published contractor rate card.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,
 source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Zagreb',v.min_price,v.max_price,v.scope,
 v.includes,v.excludes,'Adaptacije Rudi d.o.o.','https://www.adaptacije-rudi.org/cijena/',
 'contractor_price_list',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Soboslikarski radovi','Gletanje zidova i stropova', 'm²',6.00,10.00,'Rad prema objavljenom cjeniku; priprema i materijal provjeriti u ponudi.',ARRAY['Gletanje'],ARRAY['Materijal i dodatna priprema ako nisu navedeni']),
 ('Soboslikarski radovi','Bojanje gletanih zidova', 'm²',8.00,15.00,'Rad prema objavljenom cjeniku; broj premaza i materijal provjeriti.',ARRAY['Bojanje gletanih zidova'],ARRAY['Materijal i dodatna priprema ako nisu navedeni']),
 ('Podopolagački radovi','Postavljanje laminata', 'm²',15.00,25.00,'Cjenik izvođača; podloga, podložna folija i lajsne provjeriti zasebno.',ARRAY['Postavljanje laminata'],ARRAY['Laminat i dodatni materijal ako nisu navedeni'])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (SELECT 1 FROM public.price_benchmarks b WHERE b.region='Zagreb' AND b.source_url='https://www.adaptacije-rudi.org/cijena/' AND b.item_name=v.item_name);