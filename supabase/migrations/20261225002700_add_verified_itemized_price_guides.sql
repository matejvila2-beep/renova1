-- Add itemized, source-grounded price references.
-- All single-source observations remain low-confidence and are not market averages.
INSERT INTO public.price_sources (source_name, source_url, active)
VALUES
 ('Trebam.hr – adaptacija stana (nacionalni cjenik)','https://www.trebam.hr/cijene/adaptacija-stana/adaptacija-stana-kljuc-u-ruke',true),
 ('Trebam.hr – keramičarski radovi (nacionalni cjenik)','https://www.trebam.hr/cijene/keramicari/keramicarski-radovi-cijena',true),
 ('Keramičar Osijek – lokalni cjenik radova','https://keramicarosijek.com/',true),
 ('Keramičar Rijeka – lokalni cjenik radova','https://keramicar-rijeka.com/cjenik.html',true),
 ('Keramičar Split – lokalni cjenik radova','https://keramicar-split.com/cjenik.html',true)
ON CONFLICT (source_url) DO UPDATE
SET source_name=EXCLUDED.source_name,active=true,updated_at=now();

-- Osijek: exact published price table from CijeneRadova.hr.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Osijek',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'CijeneRadova.hr',
 'https://cijeneradova.hr/savjeti/koliko-kosta-adaptacija-stana-osijek/',
 'published_price_guide',DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Demontažni radovi','Skidanje starih pločica – samo rad','m²',14.00,18.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Skidanje starih pločica'],ARRAY['Materijal i odvoz otpada']),
 ('Podopolagački radovi','Izravnavanje poda samonivelirajućom masom – samo rad','m²',7.00,9.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Rad izravnavanja poda'],ARRAY['Materijal']),
 ('Podopolagački radovi','Izravnavanje poda samonivelirajućom masom – rad i materijal','m²',11.00,14.00,'Objavljeni cjenik za Osijek; rad i materijal.',ARRAY['Rad','Materijal za izravnavanje'],ARRAY[]::text[]),
 ('Soboslikarski radovi','Gletanje i bojanje zidova – samo rad','m²',8.00,10.00,'Komplet gletanje i bojanje; samo rad.',ARRAY['Gletanje','Bojanje'],ARRAY['Materijal']),
 ('Soboslikarski radovi','Gletanje i bojanje zidova – rad i materijal','m²',11.00,14.00,'Komplet gletanje i bojanje; rad i materijal.',ARRAY['Gletanje','Bojanje','Materijal'],ARRAY[]::text[]),
 ('Podopolagački radovi','Polaganje laminata – samo rad','m²',8.00,10.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Polaganje laminata'],ARRAY['Laminat i podloga']),
 ('Podopolagački radovi','Polaganje laminata – rad i materijal','m²',20.00,26.00,'Objavljeni cjenik za Osijek; rad i materijal.',ARRAY['Polaganje laminata','Materijal'],ARRAY[]::text[]),
 ('Parketarski radovi','Brušenje i lakiranje parketa – samo rad','m²',12.00,15.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Brušenje','Lakiranje'],ARRAY['Lak i potrošni materijal']),
 ('Parketarski radovi','Brušenje i lakiranje parketa – rad i materijal','m²',17.00,22.00,'Objavljeni cjenik za Osijek; rad i materijal.',ARRAY['Brušenje','Lakiranje','Materijal'],ARRAY[]::text[]),
 ('Keramičarski radovi','Polaganje podnih pločica – samo rad','m²',21.00,27.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Polaganje podnih pločica'],ARRAY['Pločice i potrošni materijal']),
 ('Keramičarski radovi','Polaganje podnih pločica – rad i materijal','m²',40.00,50.00,'Objavljeni cjenik za Osijek; rad i materijal.',ARRAY['Polaganje podnih pločica','Materijal'],ARRAY[]::text[]),
 ('Keramičarski radovi','Polaganje zidnih pločica – samo rad','m²',26.00,33.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Polaganje zidnih pločica'],ARRAY['Pločice i potrošni materijal']),
 ('Keramičarski radovi','Polaganje zidnih pločica – rad i materijal','m²',50.00,65.00,'Objavljeni cjenik za Osijek; rad i materijal.',ARRAY['Polaganje zidnih pločica','Materijal'],ARRAY[]::text[]),
 ('Hidroizolacija','Hidroizolacija kupaonice – samo rad','m²',10.00,13.00,'Objavljeni cjenik za Osijek; samo rad.',ARRAY['Izvedba hidroizolacije'],ARRAY['Hidroizolacijski materijal']),
 ('Hidroizolacija','Hidroizolacija kupaonice – rad i materijal','m²',20.00,26.00,'Objavljeni cjenik za Osijek; rad i materijal.',ARRAY['Izvedba hidroizolacije','Materijal'],ARRAY[]::text[]),
 ('Elektroinstalacije','Nova elektroinstalacija po m² stana – samo rad','m²',27.00,35.00,'Objavljeni cjenik za Osijek; cijena po m² stana, samo rad.',ARRAY['Radovi na novoj elektroinstalaciji'],ARRAY['Elektromaterijal']),
 ('Elektroinstalacije','Nova elektroinstalacija po m² stana – rad i materijal','m²',50.00,65.00,'Objavljeni cjenik za Osijek; cijena po m² stana, rad i materijal.',ARRAY['Radovi na novoj elektroinstalaciji','Elektromaterijal'],ARRAY[]::text[]),
 ('Vodoinstalaterski radovi','Nova vodoinstalacija po m² stana – samo rad','m²',19.00,24.00,'Objavljeni cjenik za Osijek; cijena po m² stana, samo rad.',ARRAY['Radovi na novoj vodoinstalaciji'],ARRAY['Vodoinstalaterski materijal']),
 ('Vodoinstalaterski radovi','Nova vodoinstalacija po m² stana – rad i materijal','m²',31.00,40.00,'Objavljeni cjenik za Osijek; cijena po m² stana, rad i materijal.',ARRAY['Radovi na novoj vodoinstalaciji','Materijal'],ARRAY[]::text[])
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Osijek' AND b.source_url='https://cijeneradova.hr/savjeti/koliko-kosta-adaptacija-stana-osijek/'
 AND b.item_name=v.item_name
);

-- More locally published ceramic work types, kept separate from material costs.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,v.region,v.min_price,v.max_price,v.is_floor,
 v.scope,v.includes,v.excludes,v.source_name,v.source_url,'contractor_price_list',
 DATE '2026-12-25','low',1,true
FROM (VALUES
 ('Osijek','Keramičarski radovi','Mozaik i sitni format – zahtjevnije polaganje','m²',45.00,60.00,false,'Rad bez materijala; zahtjevnije polaganje.',ARRAY['Rad polaganja'],ARRAY['Materijal i PDV ako su primjenjivi'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Osijek','Keramičarski radovi','Kupaonica do 5 m² tlocrta – rad, početna cijena','kom',2400.00,2400.00,true,'Početna cijena za radove na kupaonici do 5 m² tlocrta; materijal nije uključen.',ARRAY['Radovi adaptacije kupaonice prema dogovorenom opsegu'],ARRAY['Materijal'],'Keramičar Osijek','https://keramicarosijek.com/'),
 ('Rijeka','Keramičarski radovi','Mozaik i sitni format – zahtjevnije polaganje','m²',45.00,60.00,false,'Rad bez materijala; zahtjevnije polaganje.',ARRAY['Rad polaganja'],ARRAY['Materijal i PDV ako su primjenjivi'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Rijeka','Keramičarski radovi','Kupaonica do 5 m² tlocrta – rad, početna cijena','kom',2400.00,2400.00,true,'Početna cijena za radove na kupaonici do 5 m² tlocrta; materijal nije uključen.',ARRAY['Radovi adaptacije kupaonice prema dogovorenom opsegu'],ARRAY['Materijal'],'Keramičar Rijeka','https://keramicar-rijeka.com/cjenik.html'),
 ('Split','Keramičarski radovi','Mozaik i sitni format – zahtjevnije polaganje','m²',45.00,60.00,false,'Rad bez materijala; zahtjevnije polaganje.',ARRAY['Rad polaganja'],ARRAY['Materijal i PDV ako su primjenjivi'],'Keramičar Split','https://keramicar-split.com/cjenik.html'),
 ('Split','Keramičarski radovi','Kupaonica do 5 m² tlocrta – rad, početna cijena','kom',2400.00,2400.00,true,'Početna cijena za radove na kupaonici do 5 m² tlocrta; materijal nije uključen.',ARRAY['Radovi adaptacije kupaonice prema dogovorenom opsegu'],ARRAY['Materijal'],'Keramičar Split','https://keramicar-split.com/cjenik.html')
) AS v(region,category,item_name,unit,min_price,max_price,is_floor,scope,includes,excludes,source_name,source_url)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region=v.region AND b.source_url=v.source_url AND b.item_name=v.item_name
);

-- National references are explicitly national, never city-specific.
INSERT INTO public.price_benchmarks (
 category,item_name,unit,region,price_min_eur,price_max_eur,price_is_floor,
 scope,includes,excludes,source_name,source_url,source_type,observed_on,confidence,sample_count,is_active
)
SELECT v.category,v.item_name,v.unit,'Hrvatska',v.min_price,v.max_price,false,
 v.scope,v.includes,v.excludes,'Trebam.hr',v.source_url,'national_price_guide',
 DATE '2026-12-25','medium',1,true
FROM (VALUES
 ('Adaptacija stana','Adaptacija stana – obrtnički radovi, rad i građevinski materijal','m²',310.00,730.00,
  'Nacionalni raspon temeljen na implementiranim projektima; uključuje demontaže, odvoz, vodoinstalaterske, električarske, zidarske, keramičarske, soboslikarske i podopolagačke radove s građevinskim materijalom. Ne uključuje opremu stana.',
  ARRAY['Obrtnički radovi','Građevinski materijal','Odvoz otpada'],ARRAY['Namještaj','Stolarija','Radijatori','Bojleri'],
  'https://www.trebam.hr/cijene/adaptacija-stana/adaptacija-stana-kljuc-u-ruke'),
 ('Keramičarski radovi','Postavljanje i fugiranje pločica – nacionalni raspon','m²',15.00,28.00,
  'Nacionalni informativni raspon za postavljanje i fugiranje; cijena ovisi o složenosti, površini i formatu.',
  ARRAY['Postavljanje pločica','Fugiranje'],ARRAY['Materijal nije izričito uključen u opis cijene'],
  'https://www.trebam.hr/cijene/keramicari/keramicarski-radovi-cijena')
) AS v(category,item_name,unit,min_price,max_price,scope,includes,excludes,source_url)
WHERE NOT EXISTS (
 SELECT 1 FROM public.price_benchmarks b
 WHERE b.region='Hrvatska' AND b.source_url=v.source_url AND b.item_name=v.item_name
);