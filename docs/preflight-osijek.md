# RENOVA prije osječkog pilota

## Granice provjere

Radna osnova je main e46fc04 (lokalne cijene #317). Ranije provjere razgovora 52207417595 i prava 52129726792 na GitHub Actions pokrivale su drukčija pravila. Prva je provjeravala članstvo bez primatelja, druga stare limite 3 i 30. Za povratak nakon potvrde i test pošte korišten je dio grane internal-renova-beta-full-path. Nema spajanja naplate.

- U izoliranoj bazi primijeni samo testne datoteke navedene u project-conversation-smoke.yml. Test privacy.sql radi u transakciji koja se vraća. Obuhvaća dva izvođača, nepovezanog izvođača, pogrešno članstvo, admina, lažni identitet i očuvanje nedostupne povijesti. Za nove poruke potreban je recipient_id. Projekt kao takav i dalje prati pravila postojećeg otvorenog tržišta.
- Za probni Premium samo tests/preflight/premium-fixture.sql oponaša istek prava. Predloženo sučelje public.has_client_premium() mora se uskladiti s privatnim paketom. Bez potvrđenog prava pristup je zatvoren. Projektna usporedba i projektni PDF dodatno traže vlasništvo. Pojedinačne ponude, njihove PDF datoteke i evidencija troškova ostaju dostupni. Izvoz projekta izostavlja razgovore, fotografije i privatne poveznice.
- Za ponavljanje testa stare kvote izdvoji iz commita b566903 samo tests/renova-plan-isolation/fixture.sql i tri SQL datoteke iz supabase/preview navedene niže. Primijeni tests/preflight/preview-limits.patch samo na tu radnu kopiju. U praznoj lokalnoj bazi quota s osnovnom testnom shemom i RPC-om za ponude učitaj fixture.sql, client-active-inquiry-limit.sql, client-premium-plan-access.sql i quote-monthly-quota.sql tim redom. Pokreni `QUOTA_TEST_PORT=<lokalni port> node tests/preflight/limits.cjs` s instaliranim paketom pg. Skripta postavlja sintetičke račune i aktivira testne brojače. Pokreni je ponovo na usklađenom privatnom paketu. Nema automatiziranog prijenosa probnih kvota u produkciju.
- Javno pokreni `python3 tests/preflight/sitemap.py`. Provjerava izravne GET odgovore i odbija preusmjerenja. Za Googleov stvarni status u potvrđenom URL-prefix svojstvu provjeri Sitemaps, zadnje čitanje i pojedinosti pogreške. Ako dohvat i dalje pada, usporedi vrijeme pokušaja s pristupnim zapisima hostinga prije bilo kakve izmjene. Provjeri indeksiranje ključnih URL-ova zasebno.

## Uvođenje i siguran povratak

1. Bez aktivacije dok se ne usporede stvarna evidencija migracija, stupci, RLS politike, ovlasti po stupcima, funkcije, okidači za obavijesti i kanali uživo s testnom shemom. Provjeriti da nema slanja sadržaja poruka svim članovima. Uskladiti ugovor za Premium i mjesečnu kvotu s privatnom granom.
2. Nakon zasebnog odobrenja sačuvati definicije trenutne sheme i provjeriti točku oporavka. Pregledati samo nedostajuće izmjene na kopiji. Bez globalne primjene migracija ili ponavljanja već primijenjenih. Prvo zaštita poruka u bazi, zatim kompatibilni klijent. Stari klijent neće moći slati bez primatelja. Ne nagađati publiku starih poruka.
3. Zaustaviti uvođenje pri nepravilnom pristupu ili dvostrukoj ponudi. Za poruke zadržati ograničavajući RLS, po potrebi privremeno zatvoriti čitanje i pisanje nakon odobrenja. Vratiti samo kompatibilnu verziju sučelja. Zatvoriti Premium funkcije pri grešci. Ne vraćati široke politike ni staru javnu usporedbu. Sačuvati primatelje, povijest i potrošnju. Ponoviti provjere prije nastavka.

## Pilot s dvije osječke ekipe

- Dogovoriti sudjelovanje s dvije provjerene ekipe, njihove stvarne profile i rok odgovora. Isključiti sintetičke račune iz stvarnog okruženja.
- Uz suglasnost poslati jedan probni opis objema ekipama. Kupaonica u Osijeku, 5,5 m², drugi kat bez lifta, uklanjanje stare keramike, odvoz, hidroizolacija i 22 m² novih pločica. Izostaviti adresu i kontakt iz otvorenog opisa.
- Razdvojiti zid i pod, rad i materijal, iznošenje, volumen otpada i PDV. Cijena rada za pod nema potvrđen opseg za sve pločice. Za odvoz provjeriti odgovara li tarifna količina. Nepoznato ostaviti bez cijene. Djelomičan zbroj označiti.
- Svaka ekipa zasebno potvrđuje primitak i šalje jednu ponudu. Provjeriti privatnost i na nadzornoj ploči. Zabilježiti vrijeme, prepreke i status nakon osvježavanja. Pri sumnji na otkrivanje podataka odmah zaustaviti pilot.
