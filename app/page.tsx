"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const spaces = [
  { label: "Dnevni boravak", tag: "PROSTOR ZA ŽIVOT", href: "/novi-projekt", number: "01" },
  { label: "Kuhinja", tag: "SRCE DOMA", href: "/kalkulator", number: "02" },
  { label: "Kupaonica", tag: "MALI LUKSUZ", href: "/novi-projekt", number: "03" },
  { label: "Cijeli dom", tag: "VELIKA PROMJENA", href: "/izvodaci", number: "04" },
];

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);
  const [activeSpace, setActiveSpace] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  const accountHref = signedIn ? "/dashboard" : "/prijava";
  const accountLabel = signedIn ? "Moje renovacije" : "Prijavi se";

  return (
    <main className="home-modern">
      <div className="wrap">
        <nav className="nav">
          <Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link>
          <button className="mobile-menu-toggle" type="button" aria-label={mobileMenuOpen ? "Zatvori izbornik" : "Otvori izbornik"} aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen((open) => !open)}><span /> <span /> <span /></button>
          <div className={mobileMenuOpen ? "navlinks menu-open" : "navlinks"}>
            <Link href="/inspiracija" onClick={() => setMobileMenuOpen(false)}>Inspiracija</Link>
            <a href="#kako" onClick={() => setMobileMenuOpen(false)}>Kako funkcionira</a>
            <Link href="/kalkulator" onClick={() => setMobileMenuOpen(false)}>Kalkulator</Link>
            <Link href="/izvodaci" onClick={() => setMobileMenuOpen(false)}>Izvođači</Link>
            <Link onClick={() => setMobileMenuOpen(false)} className="btn" href={accountHref}>{accountLabel}</Link>
          </div>
        </nav>
      </div>

      <section className="cinema-hero">
        <video className="cinema-video" autoPlay muted loop playsInline preload="metadata" poster="https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1920">
          <source src="https://videos.pexels.com/video-files/10135156/10135156-hd_1920_1080_30fps.mp4" type="video/mp4" />
        </video>
        <div className="cinema-shade" />
        <div className="cinema-content">
          <div className="cinema-kicker"><span /> RENOVACIJA, ALI PAMETNIJE</div>
          <h1>Prostor kakav želiš.<br /><em>Put do njega bez kaosa.</em></h1>
          <p>Pronađi inspiraciju, isplaniraj troškove, pregledaj profile izvođača, pošalji upite i prati renovaciju — sve na jednom mjestu.</p>
          <div className="cinema-actions">
            <Link className="btn lime" href={signedIn ? "/novi-projekt" : "/prijava?role=client&next=%2Fnovi-projekt"}>Započni svoj projekt <span>↗</span></Link>
            <Link className="cinema-link" href="/kalkulator">Procijeni troškove <span>→</span></Link>
          </div>
        </div>
        <div className="cinema-bottom"><span>IDEJE KOJE POSTAJU PROSTORI</span><span className="scroll-cue">POMAKNI PREMA DOLJE <b>↓</b></span></div>
      </section>

      <div className="wrap">
        <section id="inspiracija" className="inspiration-section">
          <div className="section-topline"><span className="eyebrow">PRONAĐI SVOJ STIL</span><span className="section-index">01 — INSPIRACIJA</span></div>
          <div className="inspiration-heading">
            <div><h2>Svaki prostor ima<br /> <span>svoju priču.</span></h2></div>
            <p>Od prve ideje do posljednjeg detalja. Istraži mogućnosti i pronađi smjer koji odgovara baš tvom domu.</p>
          </div>
          <div className="space-tabs" role="tablist" aria-label="Odaberi prostor">
            {spaces.map((space, index) => (
              <button key={space.number} type="button" role="tab" aria-selected={activeSpace === index} className={activeSpace === index ? "space-tab active" : "space-tab"} onClick={() => setActiveSpace(index)}>
                <span>{space.number}</span>{space.label}<b>↗</b>
              </button>
            ))}
          </div>
          <div className="space-feature">
            <div className="space-visual">
              <div className="space-visual-image" data-space={activeSpace} />
              <div className="space-visual-caption"><span>{spaces[activeSpace].tag}</span><strong>{spaces[activeSpace].label}</strong></div>
            </div>
            <div className="space-copy">
              <span className="eyebrow">TVOJA SLJEDEĆA IDEJA</span>
              <h3>{["Mjesto za trenutke koji traju.", "Prostor u kojem sve počinje.", "Mali rituali, veliki užitak.", "Dom koji raste s tobom."][activeSpace]}</h3>
              <p>Istraži ideje, složi okvirni budžet i pretvori inspiraciju u konkretan plan.</p>
              <Link className="text-link" href={spaces[activeSpace].href}>Istraži mogućnosti <span>↗</span></Link>
            </div>
          </div>
          <div className="inspiration-all-link"><Link className="btn light" href="/inspiracija">Istraži cijelu galeriju ideja ↗</Link></div>
        </section>

        <section id="kako" className="journey-section">
          <div className="section-topline"><span className="eyebrow">OD IDEJE DO GOTOVOG PROSTORA</span><span className="section-index">02 — JEDNOSTAVNO</span></div>
          <h2>Ti zamišljaš. <span>RENOVA povezuje.</span></h2>
          <div className="journey-grid">
            <Link href="/novi-projekt" className="journey-card"><span className="journey-no">01 / POKRENI</span><div className="journey-icon">✳</div><h3>Opiši svoju renovaciju</h3><p>Unesi vrstu prostora, grad, površinu, budžet i radove koje želiš izvesti.</p><span className="journey-arrow">Kreiraj projekt ↗</span></Link>
            <Link href="/kalkulator" className="journey-card"><span className="journey-no">02 / ISPLANIRAJ</span><div className="journey-icon">⌁</div><h3>Isplaniraj budžet</h3><p>Procijeni troškove i pripremi realniji plan prije početka radova.</p><span className="journey-arrow">Otvori kalkulator ↗</span></Link>
            <Link href="/izvodaci" className="journey-card"><span className="journey-no">03 / POVEŽI SE</span><div className="journey-icon">↗</div><h3>Pronađi stručnjake</h3><p>Pregledaj izvođače i pošalji upit za svoj projekt.</p><span className="journey-arrow">Pregledaj izvođače ↗</span></Link>
          </div>
        </section>

        <section className="contractor-invite" aria-labelledby="contractor-invite-title">
          <div className="contractor-invite-copy">
            <span className="eyebrow">ZA IZVOĐAČE I OBRTNIKE</span>
            <h2 id="contractor-invite-title">Pokaži svoj rad.<br /><span>Pronađi nove prilike.</span></h2>
            <p>Izradi profil svoje tvrtke, predstavi usluge i područja rada, dodaj fotografije izvedenih radova i odgovaraj na upite klijenata.</p>
            <div className="contractor-invite-actions">
              <Link className="btn" href="/prijava?role=contractor">Predstavi svoju tvrtku ↗</Link>
              <Link className="contractor-invite-link" href="/izvodaci">Pogledaj RENOVA izvođače →</Link>
            </div>
          </div>
          <div className="contractor-invite-points">
            <div><span>01</span><strong>Profil i galerija radova</strong><small>Prikaži svoje usluge, gradove i stvarne projekte.</small></div>
            <div><span>02</span><strong>Upiti za relevantne poslove</strong><small>Pregledaj projekte i komuniciraj s klijentima.</small></div>
            <div><span>03</span><strong>Recenzije nakon završenog posla</strong><small>Gradi reputaciju kroz iskustva stvarnih klijenata.</small></div>
          </div>
        </section>

        <section className="faq-section" aria-labelledby="faq-title">
          <div className="section-topline"><span className="eyebrow">DOBRO JE ZNATI</span><span className="section-index">03 — ČESTA PITANJA</span></div>
          <div className="faq-heading"><h2 id="faq-title">Prije nego kreneš,<br /><span>imamo odgovore.</span></h2><p>Jasne informacije pomažu donijeti bolje odluke prije nego što počnu radovi.</p></div>
          <div className="faq-list">
            <details><summary>Je li procjena troškova konačna cijena renovacije?</summary><p>Ne. Kalkulator daje informativnu procjenu na temelju dostupnih podataka, odabranih radova i lokacije. Konačna cijena ovisi o stvarnom stanju prostora, opsegu radova, materijalima, izvođaču i uvjetima na gradilištu. Prije odluke zatraži detaljnu pisanu ponudu.</p></details>
            <details><summary>Mogu li provjeriti ponudu koju sam dobio izvan RENOVE?</summary><p>Da. Možeš poslati postojeću ponudu kao PDF ili fotografiju i zatražiti analizu stavki, opsega, nejasnoća i mogućih rizika. Analiza je informativna i ne zamjenjuje stručni pregled ili pravni savjet.</p></details>
            <details><summary>Kako pronaći izvođača za svoj projekt?</summary><p>Opiši projekt, odaberi lokaciju i vrstu radova, a zatim pregledaj dostupne profile izvođača i pošalji upit. Prije ugovaranja provjeri reference, registraciju, osiguranje i uvjete plaćanja.</p></details>
            <details><summary>Jesu li recenzije izvođača provjerene?</summary><p>RENOVA je osmišljena tako da se recenzije vežu uz dovršene projekte i potvrdu klijenta. Oznaka potvrđene recenzije odnosi se na taj projektni tijek; sama po sebi nije jamstvo kvalitete budućih radova.</p></details>
            <details><summary>Čuva li RENOVA novac klijenata ili izvođača?</summary><p>Ne. Planovi faza i statusi projekta služe praćenju dogovorenih radova. Nemoj ih smatrati escrow uslugom ili potvrdom bankovne uplate. Način plaćanja dogovaraju klijent i izvođač prema zasebnom ugovoru.</p></details>
            <details><summary>Je li RENOVA namijenjena i izvođačima?</summary><p>Da. Izvođači mogu izraditi profil, predstaviti usluge i područja rada, prikazati projekte te odgovarati na upite potencijalnih klijenata.</p></details>
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Je li procjena troškova konačna cijena renovacije?","acceptedAnswer":{"@type":"Answer","text":"Ne. Kalkulator daje informativnu procjenu na temelju dostupnih podataka, odabranih radova i lokacije. Konačna cijena ovisi o stvarnom stanju prostora, opsegu radova, materijalima, izvođaču i uvjetima na gradilištu."}},{"@type":"Question","name":"Mogu li provjeriti ponudu koju sam dobio izvan RENOVE?","acceptedAnswer":{"@type":"Answer","text":"Da. Možeš poslati postojeću ponudu kao PDF ili fotografiju i zatražiti informativnu analizu stavki, opsega, nejasnoća i mogućih rizika."}},{"@type":"Question","name":"Kako pronaći izvođača za svoj projekt?","acceptedAnswer":{"@type":"Answer","text":"Opiši projekt, odaberi lokaciju i vrstu radova, pregledaj dostupne profile izvođača i pošalji upit."}},{"@type":"Question","name":"Čuva li RENOVA novac klijenata ili izvođača?","acceptedAnswer":{"@type":"Answer","text":"Ne. Planovi faza i statusi projekta služe praćenju dogovorenih radova, a nisu escrow usluga ni potvrda bankovne uplate."}},{"@type":"Question","name":"Jesu li recenzije izvođača provjerene?","acceptedAnswer":{"@type":"Answer","text":"Recenzije se vežu uz dovršene projekte i potvrdu klijenta. Oznaka potvrđene recenzije odnosi se na taj projektni tijek i nije jamstvo buduće kvalitete."}},{"@type":"Question","name":"Je li RENOVA namijenjena i izvođačima?","acceptedAnswer":{"@type":"Answer","text":"Da. Izvođači mogu izraditi profil, predstaviti usluge i područja rada, prikazati projekte te odgovarati na upite potencijalnih klijenata."}}]})}} />
        </section>

        <section className="home-cta">
          <div><span className="eyebrow">TVOJ PROSTOR. TVOJA PRAVILA.</span><h2>Vrijeme je da ideja<br />postane stvarnost.</h2><p>Pokreni projekt i napravi prvi korak prema prostoru kakav želiš.</p></div>
          <Link className="btn lime" href={signedIn ? "/novi-projekt" : "/prijava?role=client&next=%2Fnovi-projekt"}>Pokreni RENOVA priču ↗</Link>
          <div className="cta-orbit" />
        </section>
        <footer className="home-footer"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><span>Bolji prostor počinje dobrom idejom.</span><div className="home-footer-links"><Link href="/o-nama">O nama ↗</Link><Link href="/privatnost">Privatnost</Link><Link href="/uvjeti">Uvjeti korištenja</Link><a href="https://www.instagram.com/renova.hr/" target="_blank" rel="noopener noreferrer" aria-label="RENOVA na Instagramu">Instagram ↗</a></div></footer>
      </div>

      <style jsx>{`
        .home-modern{overflow:hidden}.mobile-menu-toggle{display:none}.cinema-hero{position:relative;min-height:min(760px,calc(100svh - 90px));height: min(760px, calc(100svh - 90px));min-height:620px;background:#1a2e24;isolation:isolate;color:#fff;overflow:hidden}
        .cinema-video,.cinema-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cinema-video{z-index:-2;animation:cinema-zoom 24s ease-in-out infinite alternate}.cinema-shade{z-index:-1;background:linear-gradient(90deg,rgba(9,24,17,.78),rgba(9,24,17,.35) 58%,rgba(9,24,17,.12)),linear-gradient(0deg,rgba(8,20,14,.45),transparent 40%)}
        .cinema-content{width:min(1200px,calc(100% - 56px));margin:auto;padding-top:clamp(110px,17vh,190px);position:relative;z-index:1}.cinema-kicker{display:flex;align-items:center;gap:11px;font-size:11px;font-weight:800;letter-spacing:2.4px;color:#e3efda}.cinema-kicker span{width:8px;height:8px;background:#d9f36b;border-radius:50%;box-shadow:0 0 0 5px #d9f36b30}
        .cinema-content h1{font:800 clamp(48px,7vw,88px)/.99 Manrope;letter-spacing:-4.5px;max-width:900px;margin:26px 0}.cinema-content h1 em{font-style:normal;color:#d9f36b}.cinema-content p{font-size:clamp(16px,1.5vw,19px);line-height:1.75;color:#edf1e9;max-width:570px}.cinema-actions{display:flex;align-items:center;gap:28px;flex-wrap:wrap;margin-top:30px}.cinema-actions .btn{padding:16px 23px}.cinema-link{font-weight:700;color:white}.cinema-link span{color:#d9f36b;margin-left:7px}.cinema-bottom{position:absolute;bottom:28px;left:50%;transform:translateX(-50%);width:min(1200px,calc(100% - 56px));display:flex;justify-content:space-between;font-size:10px;font-weight:800;letter-spacing:2px;color:#e6ece5}.scroll-cue b{color:#d9f36b;font-size:17px;margin-left:9px}
        .inspiration-section{padding:110px 0 90px}.section-topline{display:flex;justify-content:space-between;align-items:center}.section-index{font-size:10px;letter-spacing:1.7px;color:#89958d;font-weight:700}.inspiration-heading{display:flex;justify-content:space-between;align-items:end;gap:35px;margin:28px 0 38px}.inspiration-heading h2,.journey-section>h2{font:800 clamp(36px,5vw,60px)/1.04 Manrope;letter-spacing:-2.7px;margin:0}.inspiration-heading h2 span,.journey-section>h2 span{color:#78945a}.inspiration-heading>p{max-width:390px;color:#68776f;line-height:1.8;margin:0 0 5px}
        .space-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #dfe6dc;border-bottom:1px solid #dfe6dc}.space-tab{border-radius:0;background:transparent;color:#607067;box-shadow:none;border-right:1px solid #dfe6dc;justify-content:flex-start;gap:11px;padding:17px 15px;font-size:13px}.space-tab:last-child{border:0}.space-tab span{font-size:10px;color:#9aa69c}.space-tab b{margin-left:auto;color:#8da16a}.space-tab.active{background:#eaf0e4;color:#244b37}
        .space-feature{display:grid;grid-template-columns:1.3fr .7fr;gap:clamp(30px,5vw,70px);align-items:center;padding-top:30px}.space-visual{height:420px;position:relative;overflow:hidden;border-radius:24px;background:#d9e2d5}.space-visual-image{position:absolute;inset:0;background-image:url('https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1400');background-position:center;background-size:cover;transition:transform .8s cubic-bezier(.2,.7,.2,1),filter .5s ease}.space-visual-image[data-space="1"]{background-image:url('https://images.pexels.com/photos/2724749/pexels-photo-2724749.jpeg?auto=compress&cs=tinysrgb&w=1400')}.space-visual-image[data-space="2"]{background-image:url('https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1400&q=85')}.space-visual-image[data-space="3"]{background-image:url('https://images.pexels.com/photos/1642125/pexels-photo-1642125.jpeg?auto=compress&cs=tinysrgb&w=1400')}.space-feature:hover .space-visual-image{transform:scale(1.035)}.space-visual:after{content:"";position:absolute;inset:35% 0 0;background:linear-gradient(transparent,rgba(9,24,17,.65))}.space-visual-caption{position:absolute;z-index:1;bottom:26px;left:28px;color:white;display:grid;gap:8px}.space-visual-caption span{font-size:10px;letter-spacing:2px;font-weight:800;color:#d9f36b}.space-visual-caption strong{font:700 27px Manrope}.inspiration-all-link{display:flex;justify-content:flex-end;margin-top:24px}.space-copy{max-width:380px}.space-copy h3{font:800 clamp(28px,3.2vw,40px)/1.1 Manrope;letter-spacing:-1.6px;margin:17px 0}.space-copy p{color:#68776f;line-height:1.8}.text-link{display:inline-flex;gap:14px;align-items:center;margin-top:15px;font-weight:800;color:#355d43}.text-link span{color:#8da65b}
        .journey-section{padding:72px 0 110px}.journey-section>h2{margin:24px 0 36px}.journey-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:17px}.journey-card{padding:28px;border:1px solid #e0e8de;border-radius:20px;background:#fff;transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}.journey-card:hover{transform:translateY(-6px);box-shadow:0 22px 50px #19392714;border-color:#bdcfae}.journey-no{font-size:10px;font-weight:800;letter-spacing:1.6px;color:#87967f}.journey-icon{width:48px;height:48px;border-radius:15px;background:#edf3e6;color:#557442;display:grid;place-items:center;font-size:26px;margin:26px 0 18px}.journey-card h3{font:700 21px Manrope;margin:0 0 9px}.journey-card p{color:#718077;line-height:1.7;min-height:54px}.journey-arrow{display:inline-block;margin-top:15px;color:#456b3d;font-size:13px;font-weight:800}
        .faq-section{padding:10px 0 100px}.faq-heading{display:flex;justify-content:space-between;align-items:end;gap:35px;margin:28px 0 34px}.faq-heading h2{font:800 clamp(36px,5vw,60px)/1.04 Manrope;letter-spacing:-2.7px;margin:0}.faq-heading h2 span{color:#78945a}.faq-heading>p{max-width:390px;color:#68776f;line-height:1.8;margin:0 0 5px}.faq-list{border-top:1px solid #dfe6dc}.faq-list details{border-bottom:1px solid #dfe6dc;padding:0 4px}.faq-list summary{cursor:pointer;list-style:none;padding:22px 42px 22px 0;font:700 17px Manrope;position:relative}.faq-list summary::-webkit-details-marker{display:none}.faq-list summary:after{content:"+";position:absolute;right:5px;top:17px;font:500 27px Manrope;color:#78945a}.faq-list details[open] summary:after{content:"−"}.faq-list details p{max-width:780px;color:#68776f;line-height:1.8;margin:0;padding:0 30px 22px 0}
        .home-cta{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:center;gap:30px;padding:clamp(30px,5vw,62px);border-radius:28px;background:linear-gradient(120deg,#183d2e,#244c39 70%,#31543a);color:white;margin-bottom:65px}.home-cta .eyebrow{color:#d9f36b}.home-cta h2{font:800 clamp(34px,4.4vw,54px)/1.04 Manrope;letter-spacing:-2px;margin:17px 0}.home-cta p{color:#d7e1d8;line-height:1.7}.home-cta .btn{position:relative;z-index:1;white-space:nowrap}.cta-orbit{position:absolute;width:360px;height:360px;border:1px solid #d9f36b25;border-radius:50%;right:5%;top:-180px;box-shadow:0 0 0 35px #d9f36b08,0 0 0 70px #d9f36b06;animation:orbit-float 10s ease-in-out infinite alternate;pointer-events:none}
        .home-footer{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:0 0 35px;color:#78857c;font-size:12px}.home-footer .logo{color:#173f30}.home-footer-links{display:flex;align-items:center;gap:18px}.home-footer-links a{font-weight:700;color:#456b3d}
        .contractor-invite{display:grid;grid-template-columns:1.05fr .95fr;gap:clamp(28px,5vw,65px);align-items:center;padding:clamp(30px,5vw,58px);margin:0 0 70px;border:1px solid #dfe8dc;border-radius:26px;background:linear-gradient(135deg,#f0f4eb,#fff 70%)}.contractor-invite-copy h2{font:800 clamp(32px,4.2vw,49px)/1.08 Manrope;letter-spacing:-2px;margin:15px 0}.contractor-invite-copy h2 span{color:#78945a}.contractor-invite-copy p{max-width:510px;color:#68776f;line-height:1.8}.contractor-invite-actions{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:24px}.contractor-invite-link{font-size:13px;font-weight:800;color:#355d43}.contractor-invite-points{display:grid;gap:10px}.contractor-invite-points>div{display:grid;grid-template-columns:38px minmax(0,1fr);column-gap:13px;row-gap:4px;padding:17px;border:1px solid #e1e8df;border-radius:15px;background:#ffffffd9}.contractor-invite-points>div>span{grid-row:span 2;width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:#eaf1e4;color:#557442;font-size:11px;font-weight:800}.contractor-invite-points strong{font:700 14px Manrope;color:#243b2e}.contractor-invite-points small{font-size:12px;line-height:1.5;color:#718077}
        @keyframes cinema-zoom{from{transform:scale(1)}to{transform:scale(1.09)}}@keyframes orbit-float{from{transform:translateY(-8px)}to{transform:translateY(25px)}}
        @media(max-width:760px){.faq-heading{display:block}.faq-heading>p{margin-top:20px}.faq-list summary{font-size:15px;padding:19px 36px 19px 0}.faq-section{padding-bottom:65px}}
        @media(max-width:760px){.contractor-invite{grid-template-columns:1fr;padding:25px 20px;margin-bottom:42px}.contractor-invite-actions{align-items:flex-start;flex-direction:column;gap:13px}.mobile-menu-toggle{display:flex;width:44px;height:44px;min-height:44px;padding:10px;flex-direction:column;justify-content:center;gap:5px;border:1px solid #dfe6dc;border-radius:12px;background:#fff;box-shadow:none}.mobile-menu-toggle span{display:block;width:19px;height:2px;background:#234b3b;border-radius:2px}.home-modern .nav{position:relative;z-index:10}.home-modern .navlinks{display:none;position:absolute;top:calc(100% - 2px);left:0;right:0;width:100%;padding:12px;background:#fff;border:1px solid #e1e8df;border-radius:16px;box-shadow:0 18px 40px rgba(24,52,39,.14);flex-direction:column;align-items:stretch;gap:4px;overflow:visible}.home-modern .navlinks.menu-open{display:flex}.home-modern .navlinks a{padding:11px 12px;border-radius:9px}.home-modern .navlinks a:hover{background:#f1f5ed}.home-modern .navlinks .btn{margin-top:5px;justify-content:center}.cinema-hero{height:680px;min-height:600px}.cinema-content{width:calc(100% - 36px);padding-top:145px}.cinema-content h1{font-size:clamp(43px,11vw,62px);letter-spacing:-2.5px}.cinema-shade{background:linear-gradient(90deg,rgba(9,24,17,.78),rgba(9,24,17,.42)),linear-gradient(0deg,rgba(8,20,14,.55),transparent 55%)}.cinema-bottom{width:calc(100% - 36px);font-size:8px;letter-spacing:1px}.inspiration-section{padding:70px 0 55px}.inspiration-heading{display:block}.inspiration-heading h2,.journey-section>h2{font-size:39px}.inspiration-heading>p{margin-top:18px}.section-index{display:none}.space-tabs{grid-template-columns:repeat(2,1fr)}.space-tab{border-bottom:1px solid #dfe6dc}.space-tab:nth-child(2){border-right:0}.space-tab:nth-child(3),.space-tab:nth-child(4){border-bottom:0}.space-feature{grid-template-columns:1fr;gap:24px}.space-visual{height:310px}.journey-section{padding:50px 0 70px}.journey-grid{grid-template-columns:1fr}.journey-card{padding:23px}.journey-card p{min-height:0}.home-cta{display:block;padding:30px 24px;margin-bottom:42px}.home-cta .btn{margin-top:15px}.home-footer{flex-wrap:wrap}.home-footer>span{order:3;width:100%}}
        @media(prefers-reduced-motion:reduce){.cinema-video,.cta-orbit{animation:none}.journey-card,.space-visual-image{transition:none}.cinema-video{display:none}}



        /* iOS Safari keeps :hover after a tap; never let one menu link look selected */
        @media(max-width:760px) and (hover:none){
          .home-modern .navlinks.menu-open>a:not(.btn),
          .home-modern .navlinks.menu-open>a:not(.btn):hover,
          .home-modern .navlinks.menu-open>a:not(.btn):active,
          .home-modern .navlinks.menu-open>a:not(.btn):focus,
          .home-modern .navlinks.menu-open>a:not(.btn):focus-visible{
            background:#f8faf6!important;
            border:1px solid #edf1eb!important;
            color:#29483b!important;
            box-shadow:none!important;
            filter:none!important;
            transform:none!important;
          }
          .home-modern .navlinks.menu-open>a.btn,
          .home-modern .navlinks.menu-open>a.btn:hover,
          .home-modern .navlinks.menu-open>a.btn:active,
          .home-modern .navlinks.menu-open>a.btn:focus{
            background:#123f30!important;color:#fff!important;
            box-shadow:0 5px 12px rgba(18,63,48,.15)!important;
          }
        }
        @media(max-width:760px) and (hover:hover) and (pointer:fine){
          .home-modern .navlinks.menu-open>a:not(.btn):hover{
            background:#edf4e9;border-color:#dbe8d6;
          }
        }
        /* Consistent states for every mobile menu item */
        @media(max-width:760px){
          .home-modern .navlinks.menu-open{
            background:#fff!important;opacity:1!important;
            isolation:isolate;overflow:hidden;
          }
          .home-modern .navlinks.menu-open>a:not(.btn){
            background:#f7f9f5!important;
            border:1px solid #e8eee6!important;
            border-radius:12px!important;
            color:#29483b!important;
            font-size:15px!important;font-weight:650!important;
            box-shadow:none!important;
            text-decoration:none!important;
          }
          .home-modern .navlinks.menu-open>a:not(.btn):hover,
          .home-modern .navlinks.menu-open>a:not(.btn):active,
          .home-modern .navlinks.menu-open>a:not(.btn):focus,
          .home-modern .navlinks.menu-open>a:not(.btn):focus-visible{
            background:#f7f9f5!important;
            border-color:#e8eee6!important;
            color:#29483b!important;
            box-shadow:none!important;
          }
          .home-modern .navlinks.menu-open>a:not(.btn):focus:not(:focus-visible){outline:none!important}
          .home-modern .navlinks.menu-open>a:not(.btn):focus-visible{
            outline:2px solid #83a995!important;outline-offset:1px;
          }
          .home-modern .navlinks.menu-open>a.btn,
          .home-modern .navlinks.menu-open>a.btn:hover,
          .home-modern .navlinks.menu-open>a.btn:focus,
          .home-modern .navlinks.menu-open>a.btn:active{
            background:#123f30!important;color:#fff!important;
            border:0!important;box-shadow:0 5px 12px rgba(18,63,48,.15)!important;
          }
        }
        /* Centered, balanced mobile navigation dropdown */
        @media(max-width:760px){
          .home-modern>.wrap{width:calc(100% - 32px);margin-inline:auto}
          .home-modern .nav{width:100%;margin-inline:auto}
          .home-modern .navlinks.menu-open{
            left:50%;right:auto;transform:translateX(-50%);
            width:min(420px,calc(100vw - 32px));box-sizing:border-box;
            display:flex;flex-direction:column;align-items:stretch;
            justify-content:flex-start;gap:7px;text-align:left;padding:13px;
            border:1px solid #e8eee6;border-radius:20px;
            background:rgba(255,255,255,.98);
            box-shadow:0 18px 48px rgba(16,45,33,.2);
          }
          .home-modern .navlinks.menu-open>a{
            width:100%;height:52px;min-height:52px;max-height:52px;
            flex:0 0 52px;box-sizing:border-box;display:flex;
            align-items:center;justify-content:flex-start;text-align:left;
            padding:8px 14px;margin:0;line-height:1.2;
            border:1px solid #edf1eb;border-radius:12px;
            background:#f8faf6;color:#29483b;font-size:15px;font-weight:650;
            transition:background .15s ease,border-color .15s ease;
          }
          .home-modern .navlinks.menu-open>a:active{background:#edf4e9;border-color:#dbe8d6}
          .home-modern .navlinks.menu-open>a:not(.btn)::after{
            content:"›";margin-left:auto;color:#7a9183;font-size:22px;font-weight:400;
          }
          .home-modern .navlinks.menu-open>a.btn,
          .home-modern .navlinks.menu-open .btn{
            width:100%;height:50px;min-height:50px;max-height:50px;
            flex:0 0 50px;margin:3px 0 0;padding:10px 14px;
            justify-content:center;text-align:center;border:0;border-radius:14px;
            background:#123f30;color:#fff;font-size:15px;font-weight:700;
            box-shadow:0 5px 12px rgba(18,63,48,.15);
          }
          .mobile-menu-toggle{flex:0 0 48px;align-items:center;justify-content:center}
          .home-modern .nav>.logo{display:inline-flex;align-items:center}
        }
      `}
</style>
    </main>
  );
}
