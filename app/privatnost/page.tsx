import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Obavijest o privatnosti",
  description: "Informacije o obradi osobnih podataka i analitici na platformi RENOVA.",
  alternates: { canonical: "/privatnost" },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return <main className="page"><div className="wrap">
    <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/" className="btn light">Početna</Link></nav>
    <header className="pagehead"><div className="eyebrow">TRANSPARENTNOST I PODACI</div><h1>Obavijest o privatnosti</h1><p className="muted">Radna verzija za dovršetak prije javnog marketinškog lansiranja.</p></header>
    <div className="panel" style={{borderColor:"#d6a64c",background:"#fffaf0"}}><strong>Važno — potrebno je dopuniti prije objave</strong><p>Upravitelj obrade, službeni naziv i pravni oblik, OIB, registrirana adresa, kontakt za privatnost, stvarni rokovi čuvanja i popis svih pružatelja usluga moraju se potvrditi i unijeti. Ova stranica nije zamjena za pravni pregled.</p></div>
    <section className="section"><h2>1. Tko je voditelj obrade?</h2><p>Voditelj obrade: <strong>[UNIJETI PUNI NAZIV PRAVNE OSOBE / OBRTA]</strong></p><p>OIB: <strong>[UNIJETI OIB]</strong></p><p>Adresa: <strong>[UNIJETI REGISTRIRANU ADRESU]</strong></p><p>Kontakt za pitanja o privatnosti: <strong>[UNIJETI SLUŽBENI EMAIL]</strong></p></section>
    <section className="section"><h2>2. Koje podatke obrađujemo?</h2><p>Ovisno o funkciji koju koristiš, platforma može obrađivati podatke računa i prijave, kontaktne podatke, podatke o projektima i lokaciji, ponude i njihove stavke, poruke, fotografije i dokumente koje samostalno pošalješ, recenzije te podatke potrebne za sigurnost i rad usluge.</p><p>Nemoj slati posebne kategorije osobnih podataka ili podatke trećih osoba ako to nije nužno i ako nemaš odgovarajuću osnovu.</p></section>
    <section className="section"><h2>3. Analitika i izbor kolačića</h2><p>Neobavezna analitika RENOVE pokreće se tek nakon što odabereš „Prihvaćam analitiku”. Tada se bilježe posjećena putanja, nasumični identifikator sesije, domena izvora dolaska (ako postoji) i gruba kategorija uređaja. Odbijanje analitike ne bi smjelo ograničiti osnovno korištenje stranice.</p><p>Izbor se sprema u lokalnu pohranu preglednika. Možeš ga promijeniti brisanjem pohrane stranice i ponovnim odabirom. Tehnički nužni elementi prijave i sigurnosti mogu se koristiti neovisno o analitičkoj privoli.</p></section>
    <section className="section"><h2>4. Zašto obrađujemo podatke?</h2><p>Podaci se koriste za stvaranje i vođenje korisničkog računa, objavu i upravljanje projektima, povezivanje klijenata i izvođača, obradu ponuda i dokumenata koje korisnik zatraži, sigurnost, sprječavanje zlouporabe, korisničku podršku te — samo uz zasebnu privolu — za unapređenje anonimnih tržišnih statistika.</p></section>
    <section className="section"><h2>5. Dijeljenje i pružatelji usluga</h2><p>Podaci se mogu obrađivati kod pružatelja infrastrukture, baze podataka, hostinga, pohrane datoteka, analitike i komunikacijskih usluga koje su stvarno uključene u rad funkcija koje koristiš. Konačan popis izvršitelja obrade, lokacije obrade, prijenosi izvan EGP-a i odgovarajuće zaštitne mjere moraju se navesti nakon provjere produkcijske konfiguracije.</p></section>
    <section className="section"><h2>6. Koliko dugo čuvamo podatke?</h2><p>Rokovi čuvanja ovise o vrsti podatka, svrsi, ugovornim i zakonskim obvezama te potrebama rješavanja sporova. <strong>[PRIJE OBJAVE UNIJETI KONKRETNE ROKOVE PO KATEGORIJAMA I POSTUPAK BRISANJA / ANONIMIZACIJE.]</strong></p></section>
    <section className="section"><h2>7. Tvoja prava</h2><p>Ovisno o okolnostima, možeš zatražiti pristup, ispravak, brisanje, ograničenje obrade, prenosivost, uložiti prigovor ili povući privolu. Zahtjev pošalji na <strong>[SLUŽBENI EMAIL ZA PRIVATNOST]</strong>. Imaš i pravo podnijeti pritužbu nadležnom nadzornom tijelu.</p></section>
    <section className="section"><h2>8. Ažuriranja</h2><p>Ovu obavijest ažurirat ćemo kada se promijene funkcije ili načini obrade. Datum stupanja na snagu: <strong>[UNIJETI DATUM NAKON PRAVNOG PREGLEDA]</strong>.</p></section>
    <footer className="home-footer"><Link href="/">RENOVA.</Link><Link href="/uvjeti">Uvjeti korištenja</Link></footer>
  </div></main>;
}
