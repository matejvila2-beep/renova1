# RENOVA Pro: prvi plaćeni paket

## Što prodajemo

Hrvatska prvo. Klijent besplatno priprema projekt, šalje upit, pregledava ponude i prati radove. Izvođač besplatno ima profil, pregled upita, ručno sastavljanje ponude i poruke. Ne naplaćujemo upit, ne prodajemo položaj u imeniku i ne jamčimo poslove: mreža se tek gradi.

**Jedan mjesečni Pro**, u početku za izvođače koji opetovano daju slične ponude. Prva plaćena mogućnost su privatni predlošci: spremi svoje stavke i ponovno ih primijeni na novu ponudu. Iduće tek nakon provjere korištenja: izvoz ponude s logotipom i podsjetnik izvođaču za praćenje ponude. Ne prodajemo mogućnosti dok ne rade i dok zaštita nije potvrđena na poslužitelju.

**Cjenovna hipoteza: 9,99 € mjesečno.** To je iznos za test, ne obećanje cijene pri lansiranju. Ne nuditi godišnju obvezu dok nemamo dokaz da izvođači obnavljaju mjesečno. Prije naplate utvrditi prikaz cijene i poreza, račune, uvjete obnove, otkazivanje i podršku.

## Put do probne kupnje

1. Izvođač izradi profil i vidi da smije poslati ručnu ponudu bez kartice.
2. U obrascu ponude opcija spremanja i ponovne upotrebe objašnjava Pro na mjestu gdje ima smisla. Pritom ne blokiramo slanje ponude, ne skrivamo već unesene podatke i ne otvaramo naplatu automatski.
3. Na stranici paketa izvođač isproba primjer bez računa i ostavljanja podataka. Primjer nije privatna biblioteka i ne sprema se. Klijent vidi svoju besplatnu opciju, ne nepotrebnu pretplatu.
4. Uz eksplicitno pokretanje kupnje aktivni izvođač vidi jedan paket, puni iznos i učestalost prije otvaranja Stripe Checkouta. Aktivaciju potvrđuje poslužitelj nakon Stripe događaja, ne povratni URL.
5. Otkazivanje kroz korisnički portal. Pristup istječe na kraju plaćenog razdoblja, osim jasno definiranih situacija poput povrata. Poslane ponude, projekti i besplatne mogućnosti ne nestaju. Dogovoriti način preuzimanja privatnih predložaka bez aktiviranja ponovne upotrebe.

## Pilot i kriterij uspjeha

Prvo okupiti malu skupinu izvođača s redovitim ponudama. Za početak cilj je da barem 5 od 10 izradi prvi predložak, a barem 3 od 10 ponovno ga upotrijebi u 14 dana. To su pragovi za odluku, ne očekivani rezultati. Mjeriti i koliko ponuda izlazi kompletno kad korisnik radi ručno; Pro ne smije pogoršavati tu stopu. Nakon otvaranja naplate pratiti koliko korisnika koji je pokrenu dovrši Checkout, otkazivanja i zadržavanje do druge naplate. Mjeriti namjeru, ne samo preglede stranice. Događaji ne trebaju sadržavati stavke ponude, adresu, kontakt ili cijenu radova.

Za razlikovanje: [Trebam.hr za izvođače](https://www.trebam.hr/faq-izvodaci) opisuje naplatu proslijeđenih kontakata; [Houzz Pro](https://www.houzz.com/houzz-pro/pricing) nudi širi paket poslovnih alata, uključujući predloške. RENOVA za početak prodaje jedan konkretan korak, ne pristup neprovjerenoj potražnji i ne cijeli uredski sustav.

## Uvjeti za otvaranje naplate

- Izolirani Supabase i Stripe sandbox, provjeren tijek kupnja → webhook → pristup → otkazivanje → istek. Pokriti duplikate, zakašnjeli događaj, ponovni klik kupnje i krivu ulogu.
- Stvarni Pro predlošci s provjerenim server-side pristupom vlasnika. Free, istekli račun i klijent ne mogu spremati ni primjenjivati predložak. Tuđi predlošci nisu dostupni. Klijent ili izvođač bez pretplate ne gube osnovne mogućnosti.
- Provjereni Stripe račun, uvjeti pretplate, porezna konfiguracija i dostupna podrška. Nema aktivacije u produkciji samo zato što je stranica s paketima objavljena.
- Checkout ne prima proizvoljni ID cijene od korisnika. Poslužitelj učitava provjeren iznos i plan iz konfiguriranog Stripe okruženja. U slučaju nedostupnosti ne prikazujemo aktivnu kupnju ni lokalnu zamjenu cijene.
