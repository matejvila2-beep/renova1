"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  const accountHref = signedIn ? "/dashboard" : "/prijava";
  const accountLabel = signedIn ? "Moj račun" : "Prijavi se";

  return (
    <main>
      <div className="wrap">
        <nav className="nav">
          <Link className="logo" href="/">RENOVA<span>.</span></Link>
          <div className="navlinks">
            <a href="#kako">Kako funkcionira</a>
            <Link href="/kalkulator">Kalkulator</Link>
            <Link href="/izvodaci">Izvođači</Link>
            <Link href="/ai">AI Studio</Link>
            <Link href="/pretplata">Paketi</Link>
            <Link className="btn" href={accountHref}>{accountLabel}</Link>
          </div>
        </nav>

        <section className="hero">
          <div>
            <div className="eyebrow">Renovacija, ali pametnije.</div>
            <h1>Prostor kakav želiš. Put do njega bez kaosa.</h1>
            <p>Od prve ideje do zadnjeg detalja — osmisli prostor, isplaniraj troškove i poveži se s provjerenim izvođačima na jednom mjestu.</p>
            <div style={{display:"flex",gap:12,marginTop:28,flexWrap:"wrap"}}>
              <Link className="btn lime" href={signedIn ? "/novi-projekt" : "/prijava?role=client&next=%2Fnovi-projekt"}>Objavi projekt ↗</Link>
              <Link className="btn light" href="/kalkulator">Izračunaj troškove</Link>
            </div>
          </div>
          <div className="hero-art"><div className="art-note">Manje stresa. Više svog prostora.</div></div>
        </section>

        <section id="kako" className="section">
          <div className="eyebrow">Jednostavnije od početka</div>
          <h2>Tri koraka do prostora po tvojoj mjeri.</h2>
          <div className="cards">
            <article className="card"><div className="num">01 / OSMISLI</div><h3>Osmisli prostor</h3><p>Istraži mogućnosti i pripremi ideje uz RENOVA AI Studio.</p><Link href="/ai">Otvori AI Studio →</Link></article>
            <article className="card"><div className="num">02 / ISPLANIRAJ</div><h3>Isplaniraj renovaciju</h3><p>Procijeni troškove i složi pregledan plan prije radova.</p><Link href="/kalkulator">Otvori kalkulator →</Link></article>
            <article className="card"><div className="num">03 / POVEŽI SE</div><h3>Pronađi izvođača</h3><p>Objavi projekt, usporedi ponude i prati napredak na jednom mjestu.</p><Link href="/izvodaci">Pregledaj izvođače →</Link></article>
          </div>
        </section>

        <section className="section">
          <div className="band">
            <div><div className="eyebrow" style={{color:"#d8f36a"}}>Tvoj prostor. Tvoja pravila.</div><h2>Ne renoviraš samo prostor. Stvaraš nešto svoje.</h2><p>Prijavi se kao klijent ili izvođač i započni graditi bolji način renovacije.</p></div>
            <Link className="btn lime" href={accountHref}>{signedIn ? "Otvori svoj račun ↗" : "Pokreni RENOVA priču ↗"}</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
