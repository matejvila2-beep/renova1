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

- 52125374887: dva istodobna slanja na zadnjem Free mjestu; prihvaćeno samo jedno.
- 52125093116: prijavljeni vlasnik ogledne kupaonice vidi poveznicu; ostale uloge je ne vide i poveznica ne nosi podatke projekta.
- 52128485892: nadzorna ploča učitava ispravnu ulogu i zadržava nacrt u prijavljenoj mobilnoj probi.
- 52129726792: lokalni test pokrio obnavljanje, istek pretplate, prošli mjesec i isključeni Stripe način.
- 52129842264: zajednički pregled i oba mobilna preglednika; test odvojenog limita, isteka brojača i putanje za klijente i izvođače.

## Ručna provjera prije prve zatvorene bete
- **Klijent:** započni oglednu kupaonicu, usporedi dvije ponude za isti opseg, namjerno ostavi nejasan PDV ili odvoz i potvrdi da nema usporedbe. Zatim otvori plan prema opsegu. Ne koristi stvarne dokumente u javnom pregledu.
- **Izvođač:** u oglednoj radionici promijeni količinu u kopiji. Provjeri da se stari predložak nije promijenio i da je izvezeni PDF označen kao ogledni.
- **Paketi:** promijeni ulogu na usporedbi i otvori probu limita. Potvrdi jasnu razliku između predloženih ograničenja i onoga što je danas aktivno.
- **Privatnost:** potvrdi odvojeno uvjete za obradu pravih ponuda i stvarne razine pristupa. Pogledaj svaku grešku kao potencijalno blokirajuću; nemoj popunjavati nedefinirane cijene niti pretvarati probu u stvarnu naplatu da bi test prošao.

## Što učiniti kad funkcija ne radi
- Kada se testni limit i prikaz paketa ne slažu, ne prikazuj neprovjeren preostali broj. Ponovno učitaj prava; nove kvote izvan testnog okruženja ostaju isključene.
- Ako je ponuda odbijena na limitu, ne tretiraj lokalnu presliku kao poslan dokument. Korisnik mora sam preuzeti kopiju, a postojanje ponude provjeri u bazi, ne prema obavijesti.
- Ako je zamjenski PDF nečitljiv, prethodni dokument ostaje dostupno ogledno dokazno gradivo. Prijašnji rezultat više nije potvrđen. Za uklonjeni dokument resetiraj ukupni iznos, potvrde i opciju izvoza usporedbe.
- Ako se testni povrat ili webhook ne može vezati za potvrđenu testnu kupnju, ne dodjeljuj pristup. Produkcijska kupnja i stvarni PDV nisu dio ove probe.

## Kandidat za zatvoreni pregled
- [Jedan ulaz u ogledne pakete](https://renova-platform-8i11jfxi6-matejvila2-5394.vercel.app/pregled-paketa-proba) za vlasnika i probne korisnike. Ne koristiti stvarne ponude za probu.
- 52132236904: stvarna testna baza odbija četvrtu Free ponudu, preglednik čuva unos i preuzima označenu kopiju. U bazi ne nastaje ponuda. Nakon uklanjanja probnog ograničenja potvrđen je redovan unos i prijem ponude u kontroliranom testu.
- 52131179290 i 52131906676: pregled i izvoz oglednog plana, provjera skenova, uklanjanje jedne ponude i oporavak nakon nečitljivog PDF-a.
- 52132420528: sandbox povratak nakon odustajanja ne potvrđuje uplatu; javni pregled ne prikazuje mogućnost naplate.
- 52132839911: izravni pristup besplatnom kalkulatoru i početku projekta; u oglednom mobilnom scenariju gost unosi Osijek i odabire kupaonicu prije prijave.

Za odluku o početku prodaje odvojiti sljedeće provjere:
1. **Poslovno:** potvrditi tko prodaje RENOVA pakete, račun, porezni tretman i modele trajanja/otkazivanja. Jednokratni Stripe testni Checkout nije dokaz ponavljajuće Premium naplate.
2. **Proizvod:** potvrditi granice i cijene prije nego se prikažu kao važeće. Ne tvrditi da Premium plan koristi AI ili tržišne cijene kada proba koristi proračun i pravila.
3. **Objava:** provjeriti izolirani kandidat s nekoliko stvarnih testera koji koriste izmišljene dokumente. Tek zatim odvojeno odobriti objavu, pristup i eventualno uključivanje naplate.

## Završna provjera (17:10)
- 52135059579 · kombinirana proba: Chromium i WebKit, mobilni prikazi, tablet 768 px i računalo 1280 px, razdvojeni paketi, navigacija tipkovnicom te povratak na besplatan kalkulator ili projekt sa zastarjele poveznice. Ovo su simulirani prikazi; nisu provjereni fizički uređaji.
- Na javnoj RENOVA-i početna, paketi, kalkulator i početak upita vraćaju 200. Probni ulaz i probni Premium plan nisu na javnoj domeni. Izravan rad u produkciji nije dio ove promjene.
- Preporučeni prvi komercijalni slučaj: klijent s dvije ponude za kupaonicu najprije provjeri nedostaje li odvoz, PDV ili zajednički opseg. Mjeriti dolazi li do jasne odluke i bi li taj pregled platio prije dodavanja širokog “AI” obećanja.
