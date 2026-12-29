"use client";

import Link from "next/link";
import HomeNextStep from "./home-next-step";
import {SocialLinks} from "./social-links";
import {renovationTools} from "@/lib/renovation-tools";
import {inspirationRoomHref} from "@/lib/inspiration-room";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const HERO_POSTER="https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=";
const HERO_VIDEO="https://videos.pexels.com/video-files/10135156/10135156-hd_1920_1080_30fps.mp4";

const spaces = [
  { label: "Dnevni boravak", tag: "PROSTOR ZA ŽIVOT", href: inspirationRoomHref("dnevni-boravak"), number: "01" },
  { label: "Kuhinja", tag: "SRCE DOMA", href: inspirationRoomHref("kuhinja"), number: "02" },
  { label: "Kupaonica", tag: "MALI LUKSUZ", href: inspirationRoomHref("kupaonica"), number: "03" },
  { label: "Cijeli dom", tag: "VELIKA PROMJENA", href: inspirationRoomHref(), number: "04" },
];

const extraSections = ["kako","inspiracija","za-izvodace"] as const;
function revealHomeSection(id:string) {
  if(!extraSections.some(section=>section===id))return;
  const panel=document.getElementById(id);
  if(panel instanceof HTMLDetailsElement)panel.open=true;
}

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);
  const [activeSpace, setActiveSpace] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuToggle = useRef<HTMLButtonElement>(null);
  const [heroVideoEligible, setHeroVideoEligible] = useState(false);
  const [heroVideoPaused, setHeroVideoPaused] = useState(false);

  useEffect(() => {
    const desktopMotion = window.matchMedia("(min-width: 761px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const update = () => setHeroVideoEligible(desktopMotion.matches && !connection?.saveData);
    update();
    desktopMotion.addEventListener("change", update);
    connection?.addEventListener("change", update);
    return () => {
      desktopMotion.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(()=>{
    const revealHash=()=>{
      const id=location.hash.slice(1);
      if(!extraSections.some(section=>section===id))return;
      revealHomeSection(id);
      // A direct link can be resolved before the collapsed panel has laid out.
      requestAnimationFrame(()=>{if(location.hash==="#"+id)document.getElementById(id)?.scrollIntoView();});
    };
    revealHash();
    window.addEventListener("hashchange",revealHash);
    return ()=>window.removeEventListener("hashchange",revealHash);
  },[]);

  const accountHref = signedIn ? "/dashboard" : "/prijava";
  const accountLabel = signedIn ? "Moj pregled" : "Prijavi se";

  return (
    <main className="home-modern">
      <a className="home-skip" href="#alati">Preskoči na alate za renovaciju</a>
      <div className="wrap">
        <nav className="nav" aria-label="Glavni izbornik"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !mobileMenuOpen) return;
            event.preventDefault();
            setMobileMenuOpen(false);
            mobileMenuToggle.current?.focus();
          }}
          onBlur={(event) => {
            if (mobileMenuOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMobileMenuOpen(false);
          }}>
          <Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link>
          <button ref={mobileMenuToggle} className="mobile-menu-toggle" type="button" aria-label={mobileMenuOpen ? "Zatvori izbornik" : "Otvori izbornik"} aria-expanded={mobileMenuOpen} aria-controls="renova-main-navigation" onClick={() => setMobileMenuOpen((open) => !open)}><span /> <span /> <span /></button>
          <div id="renova-main-navigation" className={mobileMenuOpen ? "navlinks menu-open" : "navlinks"} aria-label="Glavna navigacija">
            <div className="mobile-menu-heading">
              <span className="mobile-menu-eyebrow">DOBRO DOŠAO U RENOVU</span>
              <strong>Što želiš danas?</strong>
            </div>
            {renovationTools.filter(tool=>tool.id!=="exterior").map((tool,index)=><Link key={tool.id} className={index===0?"mobile-nav-item nav-calculator":"mobile-nav-item"} href={tool.href} onClick={() => setMobileMenuOpen(false)}><span className="mobile-nav-item-copy"><small aria-hidden="true">{tool.mark}</small><strong>{tool.menu}</strong></span></Link>)}
            <Link className="mobile-nav-item" href="/izvodaci" onClick={() => setMobileMenuOpen(false)}><span className="mobile-nav-item-copy"><small aria-hidden="true">↗</small><strong>Izvođači</strong></span></Link>
            <a className="mobile-nav-item" href="#za-izvodace" onClick={() => {revealHomeSection("za-izvodace");setMobileMenuOpen(false);}}><span className="mobile-nav-item-copy"><small aria-hidden="true">→</small><strong>Za izvođače</strong></span></a>
            <a className="mobile-nav-item" href="#kako" onClick={() => {revealHomeSection("kako");setMobileMenuOpen(false);}}><span className="mobile-nav-item-copy"><small aria-hidden="true">?</small><strong>Kako funkcionira</strong></span></a>
            <Link onClick={() => setMobileMenuOpen(false)} className="btn mobile-menu-account" href={accountHref}>{accountLabel}<span aria-hidden="true">→</span></Link>
          </div>
        </nav>
      </div>

      <section className="cinema-hero">
        <img className="cinema-poster" src={HERO_POSTER+"1000"} srcSet={HERO_POSTER+"640 640w, "+HERO_POSTER+"1000 1000w, "+HERO_POSTER+"1920 1920w"} sizes="100vw" alt="" fetchPriority="high" />
        {heroVideoEligible&&!heroVideoPaused&&<video className="cinema-video" autoPlay muted loop playsInline preload="none" aria-hidden="true">
          <source src={HERO_VIDEO} type="video/mp4" />
        </video>}
        <div className="cinema-shade" />
        <div className="cinema-content editorial-grid"><div className="editorial-copy">
          <div className="cinema-kicker"><span /> PLAN RENOVACIJE</div>
          <h1 id="glavni-sadrzaj" tabIndex={-1}>Prvo isplaniraj radove.<br /><em>Onda zovi majstora.</em></h1>
          <p>Provjeri raspon cijena po gradu i složi što ulazi u radove. Korisno i ako već imaš svog majstora.</p>
          <div className="hero-entry" aria-label="Odaberi kako želiš krenuti">
            <Link className="hero-entry-card hero-entry-primary" href="/kalkulator"><span><small>BEZ PRIJAVE</small><strong>Otvori kalkulator</strong></span><span aria-hidden="true">↗</span></Link>
            <Link className="hero-entry-card hero-entry-secondary" href="/novi-projekt"><span><small>ZA KLIJENTE</small><strong>Započni renovaciju</strong></span><span aria-hidden="true">↗</span></Link>
          </div>
          <div className="hero-entry-budget"><Link href="/pilot/osijek-kupaonica/usporedba">Usporedi ponude <span aria-hidden="true">↗</span></Link><Link href="/radim-sam">Radim sam <span aria-hidden="true">↗</span></Link><a href="#za-izvodace" onClick={()=>revealHomeSection("za-izvodace")}>Za izvođače <span aria-hidden="true">↓</span></a></div>
        </div>
          <aside className="editorial-plan" aria-labelledby="renova-example-title">
           <div className="plan-head"><div><span>OGLEDNI PLAN</span><h2 id="renova-example-title">Renovacija kupaonice</h2></div>
            <svg viewBox="0 0 96 76" width="72" height="57" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 66H7V7h82v59H48M22 66V40a26 26 0 0 1 26 26M56 7v29h33M7 25h18v12H7M65 15h15v13H65" /><circle cx="74" cy="50" r="7"/></svg>
           </div>
           <ol><li><b>01</b><span><strong>Opseg radova</strong><small>Što ostaje, a što se mijenja</small></span></li><li><b>02</b><span><strong>Procjena budžeta</strong><small>Raspon i izvor cijene po stavci</small></span></li><li><b>03</b><span><strong>Ponuda izvođača</strong><small>Što je uključeno, a što nedostaje</small></span></li></ol>
          </aside>
        </div>
        <div className="cinema-bottom"><span>OD PRVE MJERE DO ZAVRŠETKA</span>{heroVideoEligible&&<button type="button" className="cinema-motion" onClick={()=>setHeroVideoPaused(paused=>!paused)}>{heroVideoPaused?"Pokreni pozadinski video":"Zaustavi pozadinski video"}</button>}<span className="scroll-cue">POMAKNI PREMA DOLJE <b>↓</b></span></div>
      </section>

      <div className="wrap">
        <HomeNextStep/>
        <section id="alati" className="home-story home-tools" tabIndex={-1} aria-labelledby="home-tools-title">
          <div className="home-tools-heading"><div><span className="eyebrow">ALATI ZA RENOVACIJU</span><h2 id="home-tools-title">Odaberi što ti treba.</h2></div><a href="#kako" onClick={()=>revealHomeSection("kako")}>Vidi korake renovacije <span aria-hidden="true">↓</span></a></div>
          <ul className="home-tools-grid">
            {renovationTools.map(tool=><li key={tool.id} data-tool={tool.id}><Link className="tool-link" href={tool.href}><span className="tool-mark" aria-hidden="true">{tool.mark}</span><span className="tool-detail"><strong>{tool.label}</strong><span>{tool.note}</span><small>{tool.badge}</small></span><span className="tool-arrow" aria-hidden="true">↗</span></Link></li>)}
          </ul>
        </section>
        <section className="home-extras" aria-labelledby="home-extras-title">
          <h2 id="home-extras-title">Više o Renovi</h2>
          <details id="kako" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Renovacija korak po korak</strong><small>Projekt, upit, ponude i praćenje radova</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="journey-section home-disclosure-body">
          <p className="journey-intro">Kreni od prvog koraka ili se vrati tamo gdje si stao. Projekt možeš pripremiti prije nego što išta pošalješ.</p>
          <ol className="journey-grid chronological-grid">
            <li className="journey-card"><span className="journey-no">KORAK 01</span><h3>Pripremi projekt</h3><p>Odaberi prostor, upiši što želiš promijeniti i postavi okvirni budžet.</p><Link className="journey-arrow" href="/novi-projekt">Započni svoj projekt ↗</Link></li>
            <li className="journey-card"><span className="journey-no">KORAK 02</span><h3>Pošalji upit</h3><p>Pregledaj izvođače po području rada i pošalji pripremljeni opis kad budeš spreman.</p><Link className="journey-arrow" href="/izvodaci">Pronađi izvođača ↗</Link></li>
            <li className="journey-card"><span className="journey-no">KORAK 03</span><h3>Usporedi i odluči</h3><p>Usporedi ponude po opsegu, cijeni i rokovima. Provjeri što nije uključeno prije odabira.</p><Link className="journey-arrow" href={signedIn?"/dashboard":"/prijava?role=client&next=%2Fdashboard"}>Otvori ponude u projektu ↗</Link></li>
            <li className="journey-card"><span className="journey-no">KORAK 04</span><h3>Prati radove</h3><p>Vrati se u projekt za dogovorene faze, poruke i pregled onoga što je završeno.</p><Link className="journey-arrow" href={signedIn?"/dashboard":"/prijava?role=client&next=%2Fdashboard"}>Otvori svoj projekt ↗</Link></li>
          </ol>
          <div className="journey-side" aria-label="Pomoć pri pripremi projekta"><strong>Još si u prvom koraku?</strong><a href="#inspiracija" onClick={()=>revealHomeSection("inspiracija")}>Pronađi inspiraciju ↓</a><Link href="/kalkulator">Procijeni troškove ↗</Link></div>

            </div>
          </details>
          <details id="inspiracija" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Ideje po prostoriji</strong><small>Dnevni boravak, kuhinja, kupaonica ili cijeli dom</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="home-disclosure-body">
          <div className="space-tabs" role="group" aria-label="Odaberi prostor">
            {spaces.map((space, index) => (
              <button key={space.number} type="button" aria-pressed={activeSpace === index} className={activeSpace === index ? "space-tab active" : "space-tab"} onClick={() => setActiveSpace(index)}>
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
              <Link className="text-link" href={spaces[activeSpace].href}>Pogledaj ideje za ovaj prostor <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
            </div>
          </details>
          <details id="za-izvodace" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Kako Renova radi za izvođače</strong><small>Provjeri opseg i odluči vrijedi li pripremiti ponudu</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="contractor-invite home-disclosure-body">
          <div className="contractor-invite-copy">
            <p>Prije izrade ponude vidi što klijent traži, gdje je posao i koji je željeni rok. Ako ti posao odgovara, sastavi ponudu i jasno navedi što ulazi u cijenu.</p>
            <div className="contractor-invite-actions">
              <Link className="btn" href={signedIn ? "/dashboard" : "/prijava?role=contractor"}>{signedIn ? "Otvori pregled" : "Izradi besplatan profil"} ↗</Link>
              <Link className="contractor-invite-link" href="/izvodaci">Pogledaj RENOVA izvođače →</Link>
            </div>
            <p className="contractor-invite-link">Osnovni upiti i ponude ostaju besplatni. <Link href="/pretplata" style={{textDecoration:"underline",textUnderlineOffset:3}}>Paketi i primjer Pro predloška ↗</Link></p>
          </div>
          <ol className="contractor-invite-points chronological-contractor">
            <li><span aria-hidden="true">01</span><strong>Dovrši profil</strong><small>Dodaj usluge, gradove i fotografije izvedenih radova.</small></li>
            <li><span aria-hidden="true">02</span><strong>Odaberi upit</strong><small>Provjeri odgovaraju li ti opseg, lokacija i željeni rok.</small></li>
            <li><span aria-hidden="true">03</span><strong>Pošalji ponudu</strong><small>Napiši što je uključeno u cijenu i predloži početak.</small></li>
            <li><span aria-hidden="true">04</span><strong>Prati dogovoreni posao</strong><small>Vrati se u projekt za poruke i faze izvedbe.</small></li>
          </ol>
            </div>
          </details>
        </section>

          <aside className="home-bathroom-proof" aria-labelledby="home-bathroom-title">
            <div>
              <span className="eyebrow">OSJEČKI PILOT · BEZ PRIJAVE</span>
              <h3 id="home-bathroom-title">Dvije ponude. Jesu li stvarno za isti posao?</h3>
              <p>Pogledaj na primjeru kupaonice kako provjeriti obuhvat, PDV i odvoz prije nego što odlučiš. Primjer nije stvarna ponuda.</p>
            </div>
            <div className="home-bathroom-actions">
              <Link className="btn" href="/pilot/osijek-kupaonica/usporedba">Isprobaj usporedbu ponuda ↗</Link>
              <Link className="text-link" href="/pilot/osijek-kupaonica">Pripremi opis radova ↗</Link>
            </div>
          </aside>

        <section className="home-cta" aria-labelledby="home-basic-title">
          <div><span className="eyebrow">BEZ OBVEZE</span><h2 id="home-basic-title">Kreni bez pretplate.</h2><p>Pokretanje projekta, profil izvođača, upiti i osnovne ponude ne traže plaćeni paket.</p></div>
          <Link className="btn lime" href={signedIn ? "/dashboard" : "/novi-projekt"}>{signedIn ? "Otvori moj pregled" : "Započni renovaciju"} ↗</Link>
          <div className="cta-orbit" />
        </section>
        <footer className="home-footer"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><span>Bolji prostor počinje dobrom idejom.</span><div className="home-footer-links"><Link href="/o-nama">O nama ↗</Link><SocialLinks /></div></footer>
      </div>

      <style jsx>{`
        .home-modern{overflow:hidden}.mobile-menu-toggle{display:none}.cinema-hero{position:relative;min-height:min(760px,calc(100svh - 90px));height: min(760px, calc(100svh - 90px));min-height:620px;background:#1a2e24;isolation:isolate;color:#fff;overflow:hidden}
        .cinema-poster,.cinema-video,.cinema-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cinema-poster{z-index:-3}.cinema-video{z-index:-2;animation:cinema-zoom 24s ease-in-out infinite alternate}.cinema-shade{z-index:-1;background:linear-gradient(90deg,rgba(9,24,17,.78),rgba(9,24,17,.35) 58%,rgba(9,24,17,.12)),linear-gradient(0deg,rgba(8,20,14,.45),transparent 40%)}
        .cinema-content{width:min(1200px,calc(100% - 56px));margin:auto;padding-top:clamp(110px,17vh,190px);position:relative;z-index:1}.cinema-kicker{display:flex;align-items:center;gap:11px;font-size:11px;font-weight:800;letter-spacing:2.4px;color:#e3efda}.cinema-kicker span{width:8px;height:8px;background:#d9f36b;border-radius:50%;box-shadow:0 0 0 5px #d9f36b30}
        .cinema-content h1{font:800 clamp(48px,7vw,88px)/.99 Manrope;letter-spacing:-4.5px;max-width:900px;margin:26px 0}.cinema-content h1 em{font-style:normal;color:#d9f36b}.cinema-content p{font-size:clamp(16px,1.5vw,19px);line-height:1.75;color:#edf1e9;max-width:570px}.cinema-actions{display:flex;align-items:center;gap:28px;flex-wrap:wrap;margin-top:30px}.cinema-actions .btn{padding:16px 23px}.cinema-link{font-weight:700;color:white}.cinema-link span{color:#d9f36b;margin-left:7px}.cinema-bottom{position:absolute;bottom:28px;left:50%;transform:translateX(-50%);width:min(1200px,calc(100% - 56px));display:flex;justify-content:space-between;font-size:10px;font-weight:800;letter-spacing:2px;color:#e6ece5}.scroll-cue b{color:#d9f36b;font-size:17px;margin-left:9px}
        .inspiration-section{padding:110px 0 90px}.section-topline{display:flex;justify-content:space-between;align-items:center}.section-index{font-size:10px;letter-spacing:1.7px;color:#89958d;font-weight:700}.inspiration-heading{display:flex;justify-content:space-between;align-items:end;gap:35px;margin:28px 0 38px}.inspiration-heading h2,.journey-section>h2{font:800 clamp(36px,5vw,60px)/1.04 Manrope;letter-spacing:-2.7px;margin:0}.inspiration-heading h2 span,.journey-section>h2 span{color:#78945a}.inspiration-heading>p{max-width:390px;color:#68776f;line-height:1.8;margin:0 0 5px}
        .space-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #dfe6dc;border-bottom:1px solid #dfe6dc}.space-tab{border-radius:0;background:transparent;color:#607067;box-shadow:none;border-right:1px solid #dfe6dc;justify-content:flex-start;gap:11px;padding:17px 15px;font-size:13px}.space-tab:last-child{border:0}.space-tab span{font-size:10px;color:#9aa69c}.space-tab b{margin-left:auto;color:#8da16a}.space-tab.active{background:#eaf0e4;color:#244b37}
        .space-feature{display:grid;grid-template-columns:1.3fr .7fr;gap:clamp(30px,5vw,70px);align-items:center;padding-top:30px}.space-visual{height:420px;position:relative;overflow:hidden;border-radius:24px;background:#d9e2d5}.space-visual-image{position:absolute;inset:0;background-image:url('https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1400');background-position:center;background-size:cover;transition:transform .8s cubic-bezier(.2,.7,.2,1),filter .5s ease}.space-visual-image[data-space="1"]{background-image:url('https://images.pexels.com/photos/2724749/pexels-photo-2724749.jpeg?auto=compress&cs=tinysrgb&w=1400')}.space-visual-image[data-space="2"]{background-image:url('https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1400&q=85')}.space-visual-image[data-space="3"]{background-image:url('https://images.pexels.com/photos/1642125/pexels-photo-1642125.jpeg?auto=compress&cs=tinysrgb&w=1400')}.space-feature:hover .space-visual-image{transform:scale(1.035)}.space-visual:after{content:"";position:absolute;inset:35% 0 0;background:linear-gradient(transparent,rgba(9,24,17,.65))}.space-visual-caption{position:absolute;z-index:1;bottom:26px;left:28px;color:white;display:grid;gap:8px}.space-visual-caption span{font-size:10px;letter-spacing:2px;font-weight:800;color:#d9f36b}.space-visual-caption strong{font:700 27px Manrope}.space-copy{max-width:380px}.space-copy h3{font:800 clamp(28px,3.2vw,40px)/1.1 Manrope;letter-spacing:-1.6px;margin:17px 0}.space-copy p{color:#68776f;line-height:1.8}.text-link{display:inline-flex;gap:14px;align-items:center;margin-top:15px;font-weight:800;color:#355d43}.text-link span{color:#8da65b}
        .journey-section{padding:72px 0 110px}.journey-section>h2{margin:24px 0 36px}.journey-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:17px}.journey-card{padding:28px;border:1px solid #e0e8de;border-radius:20px;background:#fff;transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}.journey-card:hover{transform:translateY(-6px);box-shadow:0 22px 50px #19392714;border-color:#bdcfae}.journey-no{font-size:10px;font-weight:800;letter-spacing:1.6px;color:#87967f}.journey-icon{width:48px;height:48px;border-radius:15px;background:#edf3e6;color:#557442;display:grid;place-items:center;font-size:26px;margin:26px 0 18px}.journey-card h3{font:700 21px Manrope;margin:0 0 9px}.journey-card p{color:#718077;line-height:1.7;min-height:54px}.journey-arrow{display:inline-block;margin-top:15px;color:#456b3d;font-size:13px;font-weight:800}
        .home-cta{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:center;gap:30px;padding:clamp(30px,5vw,62px);border-radius:28px;background:linear-gradient(120deg,#183d2e,#244c39 70%,#31543a);color:white;margin-bottom:65px}.home-cta .eyebrow{color:#d9f36b}.home-cta h2{font:800 clamp(34px,4.4vw,54px)/1.04 Manrope;letter-spacing:-2px;margin:17px 0}.home-cta p{color:#d7e1d8;line-height:1.7}.home-cta .btn{position:relative;z-index:1;white-space:nowrap}.cta-orbit{position:absolute;width:360px;height:360px;border:1px solid #d9f36b25;border-radius:50%;right:5%;top:-180px;box-shadow:0 0 0 35px #d9f36b08,0 0 0 70px #d9f36b06;animation:orbit-float 10s ease-in-out infinite alternate;pointer-events:none}
        .home-footer{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:0 0 35px;color:#78857c;font-size:12px}.home-footer .logo{color:#173f30}.home-footer-links{display:flex;flex-wrap:wrap;align-items:center;gap:0 16px}.home-footer-links a{font-weight:700;color:#456b3d}
        .contractor-invite{display:grid;grid-template-columns:1.05fr .95fr;gap:clamp(28px,5vw,65px);align-items:center;padding:clamp(30px,5vw,58px);margin:0 0 70px;border:1px solid #dfe8dc;border-radius:26px;background:linear-gradient(135deg,#f0f4eb,#fff 70%)}.contractor-invite-copy h2{font:800 clamp(32px,4.2vw,49px)/1.08 Manrope;letter-spacing:-2px;margin:15px 0}.contractor-invite-copy h2 span{color:#78945a}.contractor-invite-copy p{max-width:510px;color:#68776f;line-height:1.8}.contractor-invite-actions{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:24px}.contractor-invite-link{font-size:13px;font-weight:800;color:#355d43}.contractor-invite-points{display:grid;gap:10px}.contractor-invite-points>div{display:grid;grid-template-columns:38px minmax(0,1fr);column-gap:13px;row-gap:4px;padding:17px;border:1px solid #e1e8df;border-radius:15px;background:#ffffffd9}.contractor-invite-points>div>span{grid-row:span 2;width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:#eaf1e4;color:#557442;font-size:11px;font-weight:800}.contractor-invite-points strong{font:700 14px Manrope;color:#243b2e}.contractor-invite-points small{font-size:12px;line-height:1.5;color:#718077}
        @keyframes cinema-zoom{from{transform:scale(1)}to{transform:scale(1.09)}}@keyframes orbit-float{from{transform:translateY(-8px)}to{transform:translateY(25px)}}
        @media(max-width:760px){.contractor-invite{grid-template-columns:1fr;padding:25px 20px;margin-bottom:42px}.contractor-invite-actions{align-items:flex-start;flex-direction:column;gap:13px}.mobile-menu-toggle{display:flex;width:44px;height:44px;min-height:44px;padding:10px;flex-direction:column;justify-content:center;gap:5px;border:1px solid #dfe6dc;border-radius:12px;background:#fff;box-shadow:none}.mobile-menu-toggle span{display:block;width:19px;height:2px;background:#234b3b;border-radius:2px}.home-modern .nav{position:relative;z-index:10}.home-modern .navlinks{display:none;position:absolute;top:calc(100% - 2px);left:0;right:0;width:100%;padding:12px;background:#fff;border:1px solid #e1e8df;border-radius:16px;box-shadow:0 18px 40px rgba(24,52,39,.14);flex-direction:column;align-items:stretch;gap:4px;overflow:visible}.home-modern .navlinks.menu-open{display:flex}.home-modern .navlinks a{padding:11px 12px;border-radius:9px}.home-modern .navlinks a:hover{background:#f1f5ed}.home-modern .navlinks .btn{margin-top:5px;justify-content:center}.cinema-hero{height:680px;min-height:600px}.cinema-content{width:calc(100% - 36px);padding-top:145px}.cinema-content h1{font-size:clamp(43px,11vw,62px);letter-spacing:-2.5px}.cinema-shade{background:linear-gradient(90deg,rgba(9,24,17,.78),rgba(9,24,17,.42)),linear-gradient(0deg,rgba(8,20,14,.55),transparent 55%)}.cinema-bottom{width:calc(100% - 36px);font-size:8px;letter-spacing:1px}.inspiration-section{padding:70px 0 55px}.inspiration-heading{display:block}.inspiration-heading h2,.journey-section>h2{font-size:39px}.inspiration-heading>p{margin-top:18px}.section-index{display:none}.space-tabs{grid-template-columns:repeat(2,1fr)}.space-tab{border-bottom:1px solid #dfe6dc}.space-tab:nth-child(2){border-right:0}.space-tab:nth-child(3),.space-tab:nth-child(4){border-bottom:0}.space-feature{grid-template-columns:1fr;gap:24px}.space-visual{height:310px}.journey-section{padding:50px 0 70px}.journey-grid{grid-template-columns:1fr}.journey-card{padding:23px}.journey-card p{min-height:0}.home-cta{display:block;padding:30px 24px;margin-bottom:42px}.home-cta .btn{margin-top:15px}.home-footer{flex-wrap:wrap}.home-footer>span{order:3;width:100%}}



        .home-story{scroll-margin:20px}
        .home-skip{position:absolute;top:8px;left:8px;z-index:90;transform:translateY(-200%);color:#173d2e;background:#fff;padding:10px 14px;border-radius:8px}
        .home-skip:focus{transform:translateY(0);outline:2px solid #34764d;outline-offset:3px}
        .journey-section>h2{margin-bottom:13px}
        .journey-intro{max-width:62ch;color:#4d6255;line-height:1.55;margin:0 0 23px}
        .chronological-grid,.chronological-contractor{list-style:none;padding:0;margin:0}
        .chronological-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
        .chronological-grid .journey-card{display:flex;flex-direction:column;align-items:flex-start;min-width:0;padding:clamp(16px,2.4vw,25px)}
        .chronological-grid .journey-card h3{margin:12px 0 5px}
        .chronological-grid .journey-card p{flex:1;min-height:0;margin:0}
        .chronological-grid .journey-card :global(a.journey-arrow){display:inline-flex;align-items:center;min-height:44px;margin-top:8px;line-height:1.4;text-decoration:underline;text-underline-offset:3px;color:#2e5b3e}
        .journey-side{display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px;margin-top:18px;padding:8px 14px;background:#edf3e6;color:#264e3a;border-radius:12px}
        .journey-side :global(a){display:inline-flex;align-items:center;min-height:44px;text-decoration:underline;text-underline-offset:3px}
        .home-bathroom-proof{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,auto);align-items:center;gap:14px 28px;margin-top:18px;padding:clamp(16px,3vw,26px);border:1px solid #dfe9db;border-radius:20px;background:#fff}
        .home-bathroom-proof h3{margin:8px 0;font:800 clamp(19px,3vw,26px)/1.2 Manrope}
        .home-bathroom-proof p{margin:0;color:#526357;line-height:1.55}
        .home-bathroom-actions{display:grid;justify-items:start;gap:4px}
        .home-bathroom-actions :global(a){min-height:44px;display:inline-flex;align-items:center}
        @media(max-width:700px){.home-bathroom-proof{grid-template-columns:minmax(0,1fr)}}
        .chronological-contractor>li{display:grid;grid-template-columns:38px minmax(0,1fr);column-gap:13px;row-gap:4px;padding:14px;border:1px solid #e1e8df;border-radius:15px;background:#fff}
        .chronological-contractor>li>span{grid-row:span 2;width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:#eaf1e4;color:#395b2e;font-size:12px;font-weight:800}
        .inspiration-section.home-story{padding-top:0}
        .home-story:focus-visible,.home-story :global(a:focus-visible),.home-story button:focus-visible{outline:2px solid #34764d;outline-offset:3px}
        @media(max-width:1010px){.chronological-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:640px){.chronological-grid{grid-template-columns:minmax(0,1fr)}.journey-side{align-items:flex-start}.journey-side strong{width:100%}}
        .hero-entry{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:510px;margin-top:22px}
        .hero-entry > :global(a.hero-entry-card){display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;min-height:62px;padding:10px 14px;border:1px solid transparent;border-radius:14px;text-decoration:none}
        .hero-entry > :global(a.hero-entry-primary){background:#d9f36b;color:#17231f}
        .hero-entry > :global(a.hero-entry-secondary){background:#172d22;color:#fff;border-color:#789389}
        .hero-entry > :global(a.hero-entry-primary:hover){background:#e8fa9f}
        .hero-entry > :global(a.hero-entry-secondary:hover){background:#284638}
        .hero-entry small,.hero-entry strong{display:block;line-height:1.28}
        .hero-entry small{font-size:9px;font-weight:800;letter-spacing:1px;margin-bottom:4px}
        .hero-entry strong{font-size:clamp(13px,3.8vw,16px)}
        .hero-entry-budget{display:flex;flex-wrap:wrap;gap:0 20px;font-size:14px;margin-top:10px}
        .hero-entry-budget > :global(a){display:inline-flex;align-items:center;gap:6px;min-height:44px;text-decoration:underline;text-underline-offset:4px}
        @media(min-width:761px){.cinema-hero{height:auto}.cinema-content{padding-bottom:110px}}
        @media(max-width:760px){.cinema-hero{height:auto;min-height:520px}.cinema-content{padding-top:clamp(54px,12svh,108px);padding-bottom:88px}.hero-entry > :global(a.hero-entry-card){padding:9px 10px}}
        .cinema-motion{min-height:44px;padding:8px 14px;background:#14291dd9;border:1px solid #e8f0e660;color:#fff;font-size:12px;letter-spacing:0;white-space:nowrap}
        @media(prefers-reduced-motion:reduce){.cinema-video,.cta-orbit{animation:none}}
        .home-modern .mobile-menu-heading,.home-modern .mobile-nav-item-copy small,.home-modern :global(a.mobile-menu-account) > span{display:none}
        .home-modern .mobile-nav-item-copy strong{font-weight:inherit}
        /* Compact mobile navigation sheet — balanced for small iPhone viewports */
        @media(max-width:760px){
          .home-modern .nav{position:relative;z-index:50}
          .home-modern .navlinks.menu-open{
            position:absolute;top:calc(100% + 9px);left:0;right:0;
            width:100%;max-width:none;box-sizing:border-box;
            display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;
            gap:7px;padding:14px;background:#fff!important;opacity:1!important;
            border:1px solid #e7ece6;border-radius:20px;
            box-shadow:0 16px 38px rgba(18,43,31,.16);
            max-height:calc(100dvh - 245px);overflow-y:auto;overscroll-behavior:contain;
            -webkit-overflow-scrolling:touch;isolation:isolate;
          }
          .home-modern .mobile-menu-heading{display:flex;flex-direction:column;gap:3px;padding:1px 3px 5px}
          .home-modern .mobile-menu-eyebrow{font-size:9px;letter-spacing:1.35px;font-weight:800;color:#829187}
          .home-modern .mobile-menu-heading strong{font-size:19px;line-height:1.2;letter-spacing:-.45px;color:#183d2e}
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item),
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item:link),
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item:visited),
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item:hover),
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item:active),
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item:focus){
            display:flex!important;align-items:center;justify-content:space-between;
            width:100%;min-height:56px;height:56px;max-height:56px;flex:0 0 56px;
            box-sizing:border-box;margin:0;padding:0 13px;
            background:#f7f9f6!important;color:#214536!important;
            border:1px solid #e5ebe5!important;border-radius:13px!important;
            box-shadow:none!important;filter:none!important;transform:none!important;
            opacity:1!important;text-decoration:none!important;transition:none!important;
          }
          .home-modern .mobile-nav-item-copy{display:flex;align-items:center;gap:11px;min-width:0}
          .home-modern .mobile-nav-item-copy small{display:grid;place-items:center;flex:0 0 25px;width:25px;height:25px;
            border-radius:8px;background:#e9efe8;color:#718578;font-size:9px;font-weight:800}
          .home-modern .mobile-nav-item-copy strong{font-size:14px;line-height:1.2;font-weight:700;color:#214536}
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item)::after{
            content:"";display:block;flex:0 0 8px;width:8px;height:8px;
            border-top:1.8px solid #82958a;border-right:1.8px solid #82958a;
            transform:rotate(45deg);margin-right:3px;
          }
          .home-modern .navlinks.menu-open>:global(a.mobile-menu-account),
          .home-modern .navlinks.menu-open>:global(a.mobile-menu-account:hover),
          .home-modern .navlinks.menu-open>:global(a.mobile-menu-account:active),
          .home-modern .navlinks.menu-open>:global(a.mobile-menu-account:focus){
            display:flex!important;align-items:center;justify-content:center;gap:10px;
            width:100%;min-height:50px;height:50px;max-height:50px;flex:0 0 50px;
            box-sizing:border-box;margin:3px 0 0;padding:0 16px;
            background:#123f30!important;color:#fff!important;
            border:0!important;border-radius:14px!important;
            box-shadow:0 5px 13px rgba(18,63,48,.14)!important;
            opacity:1!important;transform:none!important;text-decoration:none!important;
            font-size:14px;font-weight:750;transition:none!important;
          }
          .home-modern :global(a.mobile-menu-account) > span{display:inline;font-size:17px}
          .home-modern .navlinks.menu-open>:global(a:focus-visible){outline:2px solid #83a995;outline-offset:2px}
        }
        @media(max-height:700px) and (max-width:760px){
          .home-modern .navlinks.menu-open{max-height:calc(100dvh - 205px);gap:6px;padding:12px}
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item){min-height:50px;height:50px;max-height:50px;flex-basis:50px}
        }


        .home-tools{padding-top:clamp(28px,5vw,56px)}
        .home-tools-heading{display:flex;justify-content:space-between;align-items:end;gap:6px 24px;flex-wrap:wrap;margin-bottom:16px}
        .home-tools-heading h2{margin:4px 0 0;font:800 clamp(28px,4vw,47px)/1.12 Manrope;letter-spacing:-.045em;color:#173f30}
        .home-tools-heading>a{min-height:44px;display:inline-flex;align-items:center;gap:8px;color:#294c3a;font-size:13px;font-weight:800;text-decoration:underline;text-underline-offset:3px}
        .home-tools-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;list-style:none;padding:0;margin:0}
        .home-tools-grid li{grid-column:span 2;display:grid;min-width:0}
        .home-tools-grid li[data-tool="calculator"],.home-tools-grid li[data-tool="quotes"]{grid-column:span 3}
        .home-tools-grid :global(a.tool-link){display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-content:start;align-items:start;gap:10px;min-height:44px;padding:14px;border:1px solid #dfe7dd;border-radius:16px;background:#fff;color:#173f30}
        .home-tools-grid :global(a.tool-link:hover){background:#f3f7ef;border-color:#96ad8c}
        .home-tools-grid li[data-tool="calculator"] :global(a.tool-link){background:#edf5dd;border-color:#b5c699}
        .tool-mark{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:#eaf1e4;font-size:17px;font-weight:800}
        .tool-detail{display:grid;gap:3px}
        .tool-detail>strong{font:800 16px/1.3 Manrope}
        .tool-detail>span{font-size:13px;line-height:1.45;color:#43594c}
        .tool-detail>small{font-size:11px;line-height:1.5;font-weight:800;color:#3b5f44}
        .tool-arrow{font-weight:800}
        .home-modern :global(a.nav-calculator){border:1px solid #b5c699;background:#edf5dd;border-radius:9px;padding:7px 10px;color:#173f30;font-weight:800}
        @media(min-width:761px){.home-modern .navlinks{gap:4px clamp(8px,1.35vw,22px)}}
        @media(max-width:760px){
          .home-modern .navlinks.menu-open{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));max-height:calc(100dvh - 106px)}
          .home-modern .mobile-menu-heading,.home-modern .navlinks.menu-open>:global(a.mobile-menu-account){grid-column:1/-1}
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item){min-height:48px;height:auto;max-height:none;padding:6px 8px;gap:4px}
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item)::after{display:none}
          .home-modern .navlinks.menu-open>:global(a.nav-calculator){background:#edf5dd!important;border-color:#b5c699!important}
          .home-modern .mobile-nav-item-copy{gap:5px}
          .home-modern .mobile-nav-item-copy small{flex:0 0 20px;width:20px;height:22px}
          .home-modern .mobile-nav-item-copy strong{font-size:13px;overflow-wrap:anywhere}
          .cinema-hero{min-height:0}
          .cinema-content{padding-top:clamp(40px,8svh,78px);padding-bottom:66px}
          .home-tools-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
          .home-tools-grid li,.home-tools-grid li[data-tool="calculator"],.home-tools-grid li[data-tool="quotes"]{grid-column:auto}
          .home-tools-grid :global(a.tool-link){grid-template-columns:minmax(0,1fr) auto;gap:4px;padding:11px}
          .tool-mark{display:none}
          .tool-detail>strong{font-size:14px}
          .tool-detail>span{font-size:12px}
        }

        .home-extras{display:grid;gap:8px;margin:clamp(22px,4vw,36px) 0}
        .home-extras>h2{font:800 clamp(20px,3vw,28px)/1.15 Manrope;margin:0 0 3px;color:#173f30}
        .home-disclosure{background:#fff;border:1px solid #dfe7dd;border-radius:14px;min-width:0}
        .home-disclosure>summary{list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;padding:8px 13px;color:#173f30;cursor:pointer;border-radius:14px}
        .home-disclosure>summary::-webkit-details-marker{display:none}
        .home-disclosure>summary>span:first-child{display:grid;gap:2px;min-width:0}
        .home-disclosure>summary strong{font:800 16px/1.26 Manrope}
        .home-disclosure>summary small{font-size:12px;color:#4a6254;line-height:1.35}
        .home-disclosure>summary:hover,.home-disclosure[open]>summary{background:#edf4e9}
        .home-disclosure>summary:focus-visible{outline:2px solid #34764d;outline-offset:3px}
        .home-disclosure-icon{position:relative;display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;border:1px solid #bfd0ba;border-radius:50%}
        .home-disclosure-icon:before,.home-disclosure-icon:after{content:"";position:absolute;background:#31543a;width:11px;height:1.5px;border-radius:2px}
        .home-disclosure-icon:after{transform:rotate(90deg)}
        .home-disclosure[open] .home-disclosure-icon:after{display:none}
        .home-disclosure .home-disclosure-body{padding:clamp(12px,2.4vw,24px)}
        .home-disclosure .contractor-invite{margin:0;border:0;border-radius:0 0 14px 14px}
        .home-disclosure .contractor-invite-actions{margin-top:12px}
        .home-disclosure .space-visual{height:clamp(190px,29vw,320px)}
        .home-disclosure .space-feature{padding-top:14px}
        .home-disclosure .journey-side{margin-top:10px}
        .home-bathroom-proof{margin:0 0 16px;padding:12px 14px;gap:6px 12px}.home-bathroom-proof h3{margin:3px 0;font-size:17px}.home-bathroom-proof p{font-size:13px}.home-bathroom-proof .text-link{margin-top:0}
        .home-cta{padding:clamp(16px,3vw,28px);margin-bottom:26px;border-radius:16px}
        .home-cta h2{font-size:clamp(23px,3vw,33px);letter-spacing:-.03em;margin:4px 0}
        .home-cta p{margin:6px 0 0;line-height:1.4}
        @media(min-width:761px){.cinema-hero{min-height:0}.cinema-content{padding-top:clamp(70px,12vh,116px);padding-bottom:86px}}
        @media(max-width:760px){.cinema-content{padding-top:clamp(32px,6svh,56px);padding-bottom:58px}.cinema-content h1{margin-top:18px;margin-bottom:16px}.cinema-bottom{bottom:18px}.home-cta .btn{margin-top:10px}}
      
        @media(min-width:1180px){
          .home-modern .nav{flex-wrap:nowrap;gap:14px}
          .home-modern .nav > :global(a.logo){display:inline-block;flex:none;white-space:nowrap}
          .home-modern .navlinks{flex:1;min-width:0;flex-wrap:nowrap;align-items:center;gap:clamp(8px,1vw,17px)}
          .home-modern .navlinks > :global(a){white-space:nowrap;font-size:14px}
          .home-modern .navlinks > :global(a.mobile-menu-account){padding-inline:13px;margin-left:4px}
        }
        .cinema-hero{background:#152c22}
        .cinema-poster,.cinema-video{opacity:.22}
        .cinema-shade{background:linear-gradient(110deg,#142c22e8 12%,#142c2278 83%)}
        .cinema-content.editorial-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));align-items:center;gap:clamp(20px,4vw,55px);padding-top:clamp(42px,8vw,116px);padding-bottom:clamp(62px,8vw,110px)}
        .editorial-copy{grid-column:span 7}.editorial-plan{grid-column:span 5}
        .editorial-copy h1{font-size:clamp(48px,5.6vw,82px);letter-spacing:-.055em;line-height:1.04;margin:17px 0 16px}
        .editorial-copy p{line-height:1.5;margin:0;max-width:48ch}
        .editorial-copy .hero-entry{grid-template-columns:minmax(0,1fr) minmax(0,1fr);margin-top:19px}
        .editorial-copy .hero-entry > :global(a.hero-entry-primary){background:#dceba9;color:#142c22}
        .editorial-copy .hero-entry > :global(a.hero-entry-secondary){background:transparent;border-color:#95aa9e}
        .editorial-copy h1 em{color:#dceba9}.editorial-copy .cinema-kicker span{background:#dceba9;box-shadow:none}
        .editorial-plan{min-width:0;background:#f4f3e8;color:#19352a;padding:clamp(17px,2.4vw,34px);border-radius:3px 22px 4px 4px;box-shadow:0 20px 60px #0b1c1766;transform:rotate(-1.25deg)}
        .plan-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.plan-head svg{flex:none}
        .plan-head span{font-size:.72rem;letter-spacing:.11em;font-weight:800}.plan-head h2{color:inherit;font-size:clamp(1.25rem,2.5vw,2.1rem);letter-spacing:-.04em;margin:4px 0 0;line-height:1.1}
        .editorial-plan ol{list-style:none;padding:0;margin:12px 0 0}.editorial-plan li{border-top:1px solid #acb7a3;display:flex;align-items:flex-start;gap:12px;padding:10px 0}.editorial-plan li:last-child{padding-bottom:0}
        .editorial-plan li b{font-size:.75rem;padding-top:3px}.editorial-plan li strong,.editorial-plan li small{display:block;color:inherit}.editorial-plan li small{font-size:.82rem;margin-top:1px}
        @media(max-width:900px){.cinema-content.editorial-grid{grid-template-columns:minmax(0,1fr);width:min(650px,calc(100% - 36px));padding-top:27px;padding-bottom:24px;gap:15px}.editorial-copy,.editorial-plan{grid-column:auto}.editorial-copy h1{font-size:clamp(32px,8.5vw,54px);margin:10px 0 11px}.editorial-copy p{font-size:15px}.editorial-copy .hero-entry{margin-top:13px}.editorial-copy .hero-entry-budget{margin-top:3px;gap:0 12px}.editorial-plan{transform:none}.plan-head svg{width:53px;height:42px}.editorial-plan li{padding:7px 0}}
        @media(max-width:760px){.cinema-bottom{display:none}}
        @media(min-width:761px) and (max-width:900px){.cinema-content.editorial-grid{padding-bottom:66px}}

      `}</style>
    </main>
  );
}
