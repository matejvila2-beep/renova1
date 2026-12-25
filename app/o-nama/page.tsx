import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "O nama",
  description: "Upoznaj RENOVA-u — digitalnu platformu koja povezuje ideje za renovaciju, planiranje troškova i pronalazak izvođača na jednom mjestu.",
  alternates: { canonical: "/o-nama" },
  openGraph: {
    title: "O nama | RENOVA",
    description: "Renovacija, ali pametnije. Ideje, planiranje i izvođači na jednom mjestu.",
    url: "/o-nama",
  },
};

const principles = [
  {
    number: "01",
    title: "Jasnije planiranje",
    text: "Dobra renovacija počinje jasnom idejom. Zato na jednom mjestu možeš istražiti mogućnosti, složiti projekt i pripremiti se za razgovor s izvođačima.",
  },
  {
    number: "02",
    title: "Informiranije odluke",
    text: "RENOVA kalkulator prikazuje dostupne cjenovne reference, njihove izvore i ograničenja kako bi lakše stekao orijentaciju prije dogovora.",
  },
  {
    number: "03",
    title: "Bolje povezivanje",
    text: "Klijenti mogu predstaviti što žele napraviti, a izvođači mogu prikazati svoje usluge i područja rada te odgovoriti na relevantne upite.",
  },
];

export default function AboutPage() {
  return (
    <main className="page">
      <div className="wrap">
        <nav className="nav" aria-label="Glavna navigacija">
          <Link className="logo" href="/">RENOVA<span>.</span></Link>
          <div className="navlinks">
            <Link href="/kalkulator">Kalkulator</Link>
            <Link href="/izvodaci">Izvođači</Link>
            <Link href="/ai">AI Studio</Link>
            <Link href="/pretplata">Paketi</Link>
            <Link className="btn light" href="/prijava">Prijava</Link>
          </div>
        </nav>

        <header className="about-hero">
          <div className="about-copy">
            <div className="eyebrow">Upoznaj RENOVA-u</div>
            <h1>Renovacija, ali pametnije.</h1>
            <p className="about-lead">
              Renoviranje doma ne bi trebalo početi kaosom, nejasnim troškovima i
              beskrajnim traženjem majstora. RENOVA okuplja ključne korake na
              jednom mjestu — od prve ideje do povezivanja s izvođačima.
            </p>
            <div className="about-actions">
              <Link className="btn lime" href="/prijava?role=client&next=%2Fnovi-projekt">Pokreni svoj projekt ↗</Link>
              <Link className="btn light" href="/kalkulator">Istraži kalkulator</Link>
            </div>
          </div>
          <div className="about-visual" aria-label="Ilustracija ugodnog, renoviranog interijera" role="img">
            <div className="about-visual-window" />
            <div className="about-visual-note"><span>RENOVA</span><strong>Od ideje do prostora po tvojoj mjeri.</strong></div>
          </div>
        </header>

        <section className="about-intro">
          <div className="eyebrow">Zašto postoji RENOVA</div>
          <h2>Manje lutanja. Više sigurnosti u svaki sljedeći korak.</h2>
          <p>
            Planiranje renovacije često znači traženje informacija na više
            mjesta, uspoređivanje različitih ponuda i pokušaj da se sve održi
            pod kontrolom. RENOVA je zamišljena kao praktično digitalno mjesto
            koje taj proces čini preglednijim i jednostavnijim.
          </p>
        </section>

        <section className="about-principles" aria-label="Što RENOVA donosi">
          {principles.map((item) => (
            <article className="about-principle" key={item.number}>
              <span className="about-number">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </section>

        <section className="about-tools">
          <div>
            <div className="eyebrow">Sve povezano u jednom iskustvu</div>
            <h2>Alati koji prate tvoju renovaciju.</h2>
            <p className="muted">Od inspiracije do konkretnog plana — odaberi gdje želiš početi.</p>
          </div>
          <div className="about-tool-list">
            <Link href="/ai" className="about-tool">
              <span className="about-tool-icon">✦</span>
              <span><strong>AI Studio</strong><small>Vizualiziraj ideje za svoj prostor.</small></span>
              <b aria-hidden="true">↗</b>
            </Link>
            <Link href="/kalkulator" className="about-tool">
              <span className="about-tool-icon">⌁</span>
              <span><strong>Kalkulator renovacije</strong><small>Istraži cijene i složi okvirnu procjenu.</small></span>
              <b aria-hidden="true">↗</b>
            </Link>
            <Link href="/izvodaci" className="about-tool">
              <span className="about-tool-icon">⌂</span>
              <span><strong>Mreža izvođača</strong><small>Pronađi stručnjake prema uslugama i području rada.</small></span>
              <b aria-hidden="true">↗</b>
            </Link>
          </div>
        </section>

        <section className="about-cta">
          <div className="eyebrow">Tvoj sljedeći korak</div>
          <h2>Spreman za bolji početak renovacije?</h2>
          <p>Otvori RENOVA račun i pretvori svoju ideju u projekt koji možeš planirati.</p>
          <div className="about-actions">
            <Link className="btn lime" href="/prijava?role=client&next=%2Fnovi-projekt">Započni kao klijent ↗</Link>
            <Link className="btn light" href="/prijava?role=contractor">Pridruži se kao izvođač</Link>
          </div>
        </section>

        <footer className="about-footer">
          <Link className="logo" href="/">RENOVA<span>.</span></Link>
          <p>Renovacija, ali pametnije.</p>
          <div><Link href="/kalkulator">Kalkulator</Link><Link href="/izvodaci">Izvođači</Link><Link href="/pretplata">Paketi</Link></div>
        </footer>
      </div>
    </main>
  );
}
