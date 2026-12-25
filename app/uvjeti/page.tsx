import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Uvjeti korištenja",
  description: "Uvjeti korištenja platforme RENOVA.",
  alternates: { canonical: "/uvjeti" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return <main className="page"><div className="wrap">
    <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/" className="btn light">Početna</Link></nav>
    <header className="pagehead"><div className="eyebrow">KORIŠTENJE PLATFORME</div><h1>Uvjeti korištenja</h1><p className="muted">Radna verzija za dovršetak prije javnog marketinškog lansiranja.</p></header>
    <div className="panel" style={{borderColor:"#d6a64c",background:"#fffaf0"}}><strong>Važno — potrebno je dopuniti prije objave</strong><p>Ove uvjete mora pregledati pravnik. Potrebno je unijeti podatke pravnog subjekta, konačan opis usluge, naknade, postupak pritužbi, pravila otkazivanja i druge obvezne informacije prije prihvaćanja korisnika.</p></div>
    <section className="section"><h2>1. Pružatelj platforme</h2><p>RENOVA pruža <strong>[PUNI NAZIV PRAVNOG SUBJEKTA, OIB, ADRESA I KONTAKT]</strong>. Ovi uvjeti uređuju pristup platformi i korištenje dostupnih funkcija.</p></section>
    <section className="section"><h2>2. Što RENOVA omogućuje?</h2><p>Platforma omogućuje predstavljanje projekata renovacije, pregled profila izvođača, slanje upita, razmjenu ponuda i dokumenata, informativne procjene troškova, inspiraciju te alate za praćenje dogovorenih faza projekta. Dostupnost pojedinih funkcija može ovisiti o računu, lokaciji i tehničkoj konfiguraciji.</p></section>
    <section className="section"><h2>3. Procjene i analiza ponuda</h2><p>Procjene troškova i trajanja, usporedbe cijena i automatska analiza dokumenata informativne su prirode. Ne predstavljaju obvezujuću ponudu izvođača, građevinski projekt, troškovnik ovlaštenog stručnjaka, jamstvo konačne cijene ili roka niti pravni, porezni ili financijski savjet. Prije ugovaranja provjeri opseg, količine, PDV, materijale, rokove, garancije i uvjete plaćanja s izvođačem.</p></section>
    <section className="section"><h2>4. Odnos klijenta i izvođača</h2><p>Klijent i izvođač samostalno provjeravaju identitet, ovlaštenja, reference, osiguranje, opseg radova, cijenu i ugovorne obveze. RENOVA nije izvođač radova i ne jamči kvalitetu, dostupnost, solventnost ni izvršenje obveza korisnika. Oznake provjere i recenzije imaju samo značenje izričito opisano na platformi.</p></section>
    <section className="section"><h2>5. Plaćanja</h2><p>Plan faza i statusi izvršenja služe organizaciji projekta. Oni sami po sebi ne potvrđuju bankovnu uplatu i ne znače da RENOVA drži sredstva ili pruža escrow uslugu. Svako aktiviranje naplate ili prijenosa sredstava mora biti posebno opisano u zasebnim uvjetima prije nego što takva funkcija postane dostupna.</p></section>
    <section className="section"><h2>6. Obveze korisnika</h2><p>Korisnik mora pružati točne informacije, imati pravo dijeliti poslane fotografije i dokumente, poštovati prava drugih osoba, ne pokušavati ometati sigurnost platforme i ne objavljivati nezakonit, obmanjujući ili štetan sadržaj.</p></section>
    <section className="section"><h2>7. Dostupnost, odgovornost i pritužbe</h2><p>Platforma se razvija i može povremeno biti nedostupna ili promijeniti funkcije. Konačna pravila odgovornosti, rješavanja pritužbi, raskida, mjerodavnog prava i nadležnosti moraju biti potvrđena pravnim pregledom prije objave.</p></section>
    <section className="section"><h2>8. Kontakt i datum primjene</h2><p>Kontakt: <strong>[SLUŽBENI KONTAKT]</strong></p><p>Datum stupanja na snagu: <strong>[UNIJETI NAKON PRAVNOG PREGLEDA]</strong>.</p></section>
    <footer className="home-footer"><Link href="/">RENOVA.</Link><Link href="/privatnost">Obavijest o privatnosti</Link></footer>
  </div></main>;
}
