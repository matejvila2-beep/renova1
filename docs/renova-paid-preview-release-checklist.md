# RENOVA: provjera spremnosti Free / Pro / Premium

Ovo nije nalog za produkcijsku objavu ni uključivanje naplate.

## Što korisnik dobiva
- **Free, klijent:** okvirni kalkulator, privatni plan, postojeći projekti i ponude te poruke projekta prema pristupu. Planirani limit jednog aktivnog javnog upita ne ograničava privatni plan.
- **Free, izvođač:** osnovni profil i ručna ponuda. Tri poslane ponude mjesečno su probni model, ne aktivno ograničenje na javnoj stranici.
- **Pro, izvođač:** 30 ponuda mjesečno u probi, uređivanje kopije predloška i ogledni PDF. Ne daje klijentski Premium i ne obećava posao.
- **Premium, klijent:** plan kupaonice po stvarnom opsegu, raspodjela unesenog budžeta, usporedba PDF ponuda uz izvor i pitanja prije prihvata. Pregled skena traži ručnu potvrdu i ne ulazi sam u izračun.

## Dokazi prije objave
1. Ponoviti registraciju, privatni plan, upit, ponudu, prihvat i privatne poruke na potpuno potrošnoj instanci. Javno pooštravanje pravila razgovora ima odvojeno odobrenje.
2. Verificirati stvarna prava na odobrenom testnom klijentu i izvođaču, uključujući otkazivanje, istek, povrat, ponovljenu dostavu događaja i zadržavanje prethodnog rada. SQL testovi ne zamjenjuju provjeru prave sesije.
3. Provjeriti da se četvrta Free ili 31. probna Pro ponuda odbija bez gubitka sadržaja koji nije poslan. Potvrditi reset po Europe/Zagreb.
4. Od dokumenta preko oznake za provjeru do izvještaja: tekstualni, tablični i skenirani primjeri, nečitke decimale, nejasni PDV, stavke koje nisu uključene, ponude različitog opsega. Ne računati uštedu ako nedostaju podaci.
5. Na iPhone/Android prikazu: kartice paketa, pregled ponude, ispravak OCR-a, potvrda usporedive cijene i preuzimanje bez prelijevanja. Axe u Chromiumu nije potvrda potpune pristupačnosti ni stvarnih uređaja.
6. Vlasnik potvrđuje prodavatelja, prikaz cijene i obnove, odgovornost za PDV i izdavanje računa prije prihvata stvarnih uplata. Sandbox podaci ne potvrđuju ta poslovna pitanja.
7. Svaki od tri koraka (UI, pravila pristupa, naplata) objaviti i provjeriti odvojeno, samo uz odgovarajuće odobrenje. Kod pogreške isključiti novo ponašanje, bez brisanja projekata, ponuda ili poruka.

## Poznati probni testovi
- 52122774807: pristupačnost i prikaz paketa.
- 52123309905: izolirani SQL limiti, odvojena prava i zadržavanje podataka nakon otkazivanja.
- 52123906795 i 52124338446: mobilni Pro/Premium tokovi, demo PDF i nacrt pitanja.
- 52124627253: javna Premium proba ne prikazuje testni Checkout.
