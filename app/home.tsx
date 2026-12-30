"use client";

import Link from "next/link";
import Image from "next/image";
import EntryIcon from "./entry-icon";
import Handover from "./handover";
import HomeArrow from "./home-arrow";
import HomeNextStep from "./home-next-step";
import {SocialLinks} from "./social-links";
import {renovationTools} from "@/lib/renovation-tools";
import {inspirationRoomHref} from "@/lib/inspiration-room";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createClient } from "@/lib/supabase/client";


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

function moveOfferArt(event:PointerEvent<HTMLDivElement>) {
  if(event.pointerType!=="mouse" || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches)return;
  const target=event.currentTarget;
  const box=target.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const x=Math.max(-1,Math.min(1,2*(event.clientX-box.left)/box.width-1));
  const y=Math.max(-1,Math.min(1,2*(event.clientY-box.top)/box.height-1));
  target.style.setProperty("--offer-rotate-x",`${(-y*4).toFixed(2)}deg`);
  target.style.setProperty("--offer-rotate-y",`${(x*5).toFixed(2)}deg`);
}
function resetOfferArt(event:PointerEvent<HTMLDivElement>) {
  event.currentTarget.style.removeProperty("--offer-rotate-x");
  event.currentTarget.style.removeProperty("--offer-rotate-y");
}

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);
  const [activeSpace, setActiveSpace] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuToggle = useRef<HTMLButtonElement>(null);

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

  const accountHref = signedIn ? "/dashboard" : "/prijava?mode=login";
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
          <div id="renova-main-navigation" className={mobileMenuOpen ? "navlinks menu-open" : "navlinks"}>
            <div className="mobile-menu-heading">
              Što želiš danas?
            </div>
            {renovationTools.filter(tool=>tool.id!=="exterior").map((tool,index)=><Link prefetch={false} key={tool.id} className={index===0?"mobile-nav-item nav-calculator":"mobile-nav-item"} href={tool.href} onClick={() => setMobileMenuOpen(false)}><span className="mobile-nav-item-copy"><strong>{tool.menu}</strong></span></Link>)}
            <Link className="mobile-nav-item" href="/izvodaci" onClick={() => setMobileMenuOpen(false)}><span className="mobile-nav-item-copy"><strong>Izvođači</strong></span></Link>
            <a className="mobile-nav-item" href="#za-izvodace" onClick={() => {revealHomeSection("za-izvodace");setMobileMenuOpen(false);}}><span className="mobile-nav-item-copy"><strong>Za izvođače</strong></span></a>
            <a className="mobile-nav-item how-link" href="#kako" onClick={() => {revealHomeSection("kako");setMobileMenuOpen(false);}}><span className="mobile-nav-item-copy"><strong>Kako funkcionira</strong></span></a>
            <Link onClick={() => setMobileMenuOpen(false)} className="btn mobile-menu-account" href={accountHref}>{accountLabel}<span aria-hidden="true"><HomeArrow direction="right" /></span></Link>
          </div>
        </nav>
      </div>

      <section className="cinema-hero" aria-labelledby="glavni-sadrzaj">
        <div className="hero-entry">
          <div className="hero-scene">
            <Image src="/renova-kupaonica-hero.png" alt="" fill preload sizes="100vw" className="hero-photo" />
            <div className="wrap">
              <div className="editorial-copy">
                <div className="cinema-kicker"><span aria-hidden="true" /> PLAN RENOVACIJE</div>
                <h1 id="glavni-sadrzaj" tabIndex={-1}>Prvo isplaniraj radove.<br /><em>Onda zovi majstora.</em></h1>
                <p>Provjeri raspon cijena po gradu, pripremi opis radova i usporedi ponude izvođača.</p>
                <div className="hero-actions">
                <Link className="hero-entry-card hero-entry-primary" href="/kalkulator">
                  <svg aria-hidden="true" width="21" height="24" viewBox="0 0 21 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="2" y="1.5" width="17" height="21" rx="2"/><path d="M6 6h9M6 11h.3m4 0h.3m4 0h.3M6 15h.3m4 0h.3m4 0h.3M6 19h.3m4 0h.3m4 0h.3"/></svg>
                  <strong>Otvori kalkulator</strong>
                  <span aria-hidden="true"><HomeArrow direction="right" size={20} /></span>
                </Link>
                <a className="hero-guide" href="#kako" onClick={()=>revealHomeSection("kako")}>Kako funkcionira <HomeArrow direction="down" /></a>
                </div>
                <small className="hero-note">Besplatno i bez prijave</small>
              </div>
            </div>
          </div>
          <div className="wrap editorial-grid">
            <div className="hero-entry-budget" role="group" aria-label="Odaberi kako želiš krenuti">
              <Link href="/novi-projekt" aria-label="Za klijente: Započni renovaciju"><EntryIcon name="plan" /><span>Započni renovaciju</span> <HomeArrow /></Link>
              <Link href="/pilot/osijek-kupaonica/usporedba"><EntryIcon name="offers" /><span>Usporedi ponude</span> <HomeArrow /></Link>
              <Link href="/radim-sam"><EntryIcon name="diy" /><span>Radim sam</span> <HomeArrow /></Link>
              <a href="#za-izvodace" onClick={()=>revealHomeSection("za-izvodace")}><EntryIcon name="work" /><span>Za izvođače</span> <HomeArrow direction="down" /></a>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="guide-layout">
          <div className="guide-photo">
            <Image src="/inspiracija/1571460.webp" alt="Dnevni boravak s drvenim stubama i velikim otvorom prema vrtu" fill sizes="(max-width: 800px) 100vw, 42vw" />
          </div>
          <div>
            <HomeNextStep/>
            <aside className="editorial-plan" aria-labelledby="renova-example-title">
              <details>
                <summary>
                  <div className="plan-cover">
                    <img className="plan-drawing" src="/renova-kupaonica.svg" width="620" height="540" alt="" />
                    <span className="plan-caption">
                      <span><small>OGLEDNI PLAN</small> <strong id="renova-example-title">Renovacija kupaonice</strong></span>
                      <span className="plan-toggle" aria-hidden="true" />
                    </span>
                  </div>
                </summary>
                <ol>
                  <li><b>01</b><span><strong>Opseg radova</strong><small>Zamjena pločica i hidroizolacija tuša</small></span></li>
                  <li><b>02</b><span><strong>Procjena budžeta</strong><small>Površina poda i zidova, raspon i izvor cijene po m²</small></span></li>
                  <li><b>03</b><span><strong>Ponuda izvođača</strong><small>Provjeri uključuje li cijena materijal, odvoz šute i PDV.</small></span></li>
                </ol>
              </details>
            </aside>
          </div>
        </div>
        <div className="home-extras guide-steps">
          <details id="kako" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Renovacija korak po korak</strong><small>Šest koraka od procjene do primopredaje</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="journey-section home-disclosure-body">
              <ol className="chronological-grid">
                <li><h3>Procjena</h3><p>Izmjeri površine i provjeri cijene u svom gradu. Odvoji rad od materijala.</p><Link href="/kalkulator">Izračunaj trošak <HomeArrow /></Link></li>
                <li><h3>Opseg radova</h3><p>Opiši prostor, rok i što treba ukloniti, ugraditi i odvesti.</p><Link href="/novi-projekt">Započni svoj projekt <HomeArrow /></Link></li>
                <li><h3>Odabir izvođača</h3><p>Provjeri usluge i područje rada. Za usporedive ponude pošalji svima isti opis.</p><Link href="/izvodaci">Pronađi izvođača <HomeArrow /></Link></li>
                <li><h3>Provjera ponuda</h3><p>Usporedi količine, PDV, rokove i izostavljene stavke prije potpisa.</p><Link href={signedIn?"/dashboard":"/prijava?role=client&next=%2Fdashboard"}>Otvori ponude u projektu <HomeArrow /></Link></li>
                <li><h3>Izvedba</h3><p>Prati faze i troškove. Prije dodatnih radova pisano potvrdi cijenu i novi rok.</p><Link href={signedIn?"/dashboard":"/prijava?role=client&next=%2Fdashboard"}>Otvori svoj projekt <HomeArrow /></Link></li>
                <li><h3>Primopredaja</h3><p>Pregledaj izvedeno s izvođačem i zabilježi što još treba popraviti.</p><a href="#primopredaja" onClick={()=>{const panel=document.querySelector("#primopredaja details");if(panel instanceof HTMLDetailsElement)panel.open=true;}}>Provjeri radove <HomeArrow direction="down"/></a></li>
              </ol>
              <div id="primopredaja"><Handover /></div>
          <div className="journey-side" aria-label="Pomoć pri pripremi projekta"><strong>Još si u prvom koraku?</strong><a href="#inspiracija" onClick={()=>revealHomeSection("inspiracija")}>Pronađi inspiraciju <HomeArrow direction="down" /></a><Link href="/kalkulator">Procijeni troškove <HomeArrow /></Link></div>

            </div>
          </details>
        </div>
        <aside id="primjer-ponude" className="home-bathroom-proof" aria-labelledby="home-bathroom-title">
            <div className="offer-editorial-art" onPointerMove={moveOfferArt} onPointerLeave={resetOfferArt} onPointerCancel={resetOfferArt}>
              <div className="sample-sheet">
                <header>Usporedba ponuda <span>01 / 02</span></header>
                <table>
                  <thead><tr><th>Radovi</th><th>Ponuda A</th><th>Ponuda B</th></tr></thead>
                  <tbody>
                    <tr><th>Demontaža</th><td>Da</td><td>Da</td></tr>
                    <tr><th>Keramika</th><td>Da</td><td>Da</td></tr>
                    <tr><th>Montaža</th><td>Da</td><td>Provjeriti</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <span className="eyebrow">PRIMJER USPOREDBE · KUPAONICA</span>
              <h2 id="home-bathroom-title">Tko montira sanitarije?</h2>
              <p>U ovom izmišljenom primjeru samo ponuda A jasno navodi montažu u zbroju. Od drugog izvođača zatraži potvrdu i ukupan iznos s PDV-om.</p>
            </div>
            <div className="home-bathroom-actions">
              <Link className="btn" href="/pilot/osijek-kupaonica/usporedba">Isprobaj usporedbu ponuda <HomeArrow /></Link>
              <Link className="text-link" href="/pilot/osijek-kupaonica">Pripremi opis radova <HomeArrow /></Link>
            </div>
          </aside>
        <section id="alati" className="home-story home-tools" tabIndex={-1} aria-labelledby="home-tools-title">
          <div className="home-tools-heading"><div><span className="eyebrow">ALATI ZA RENOVACIJU</span><h2 id="home-tools-title">Odaberi što ti treba.</h2></div><a href="#kako" onClick={()=>revealHomeSection("kako")}>Vidi korake renovacije <span aria-hidden="true"><HomeArrow direction="down" /></span></a></div>
          <ul className="home-tools-grid">
            {renovationTools.map((tool,index)=><li key={tool.id} data-tool={tool.id}><Link prefetch={false} className="tool-link" href={tool.href}><span className="tool-mark" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><span className="tool-detail"><strong>{tool.label}</strong><span>{tool.note}</span><small>{tool.badge}</small></span><span className="tool-arrow" aria-hidden="true"><HomeArrow /></span></Link></li>)}
          </ul>
        </section>
        <section className="home-extras" aria-labelledby="home-extras-title">
          <h2 id="home-extras-title">Više o Renovi</h2>
          <details id="inspiracija" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Ideje po prostoriji</strong><small>Dnevni boravak, kuhinja, kupaonica ili cijeli dom</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="home-disclosure-body">
          <div className="space-tabs" role="group" aria-label="Odaberi prostor">
            {spaces.map((space, index) => (
              <button key={space.number} type="button" aria-pressed={activeSpace === index} className={activeSpace === index ? "space-tab active" : "space-tab"} onClick={() => setActiveSpace(index)}>
                <span>{space.number}</span>{space.label}
              </button>
            ))}
          </div>
          <div className="space-feature">
            <div className="space-visual">
              <div key={activeSpace} className="space-visual-image" data-space={activeSpace} />
              <div className="space-visual-caption"><span>{spaces[activeSpace].tag}</span><strong>{spaces[activeSpace].label}</strong></div>
            </div>
            <div className="space-copy">
              <span className="eyebrow">TVOJA SLJEDEĆA IDEJA</span>
              <h3>{["Mjesto za trenutke koji traju.", "Prostor u kojem sve počinje.", "Mali rituali, veliki užitak.", "Dom koji raste s tobom."][activeSpace]}</h3>
              <p>Istraži ideje, složi okvirni budžet i pretvori inspiraciju u konkretan plan.</p>
              <Link className="text-link" href={spaces[activeSpace].href}>Pogledaj ideje za ovaj prostor <HomeArrow /></Link>
            </div>
          </div>
            </div>
          </details>
          <details id="za-izvodace" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Za izvođače · besplatno i Pro</strong><small>Od prvog upita do izmjena ponude</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="contractor-invite home-disclosure-body">
          <div className="contractor-invite-copy">
            <p>Prije izrade ponude vidi što klijent traži, gdje je posao i koji je željeni rok. Ako ti posao odgovara, sastavi ponudu i jasno navedi što ulazi u cijenu.</p>
            <div className="contractor-invite-actions">
              <Link className="btn" href={signedIn ? "/dashboard" : "/prijava?role=contractor"}>{signedIn ? "Otvori pregled" : "Izradi besplatan profil"} <HomeArrow /></Link>
              <Link className="contractor-invite-link" href="/izvodaci">Pogledaj RENOVA izvođače <HomeArrow direction="right" /></Link>
            </div>
            <div className="pro-intro">
              <span className="eyebrow">Contractor Pro · Uskoro dostupno</span>
              <h3>Još jedna izmjena ponude?</h3>
              <p>Klijent želi da ipak ti nabaviš pločice. Isprobaj kako bi usporedio novu verziju s prvom. Upiti i slanje ponuda ostaju besplatni.</p>
              <Link href="/pretplata#primjer-predloska">Isprobaj Pro predložak <HomeArrow /></Link>
            </div>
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

        <section className="packages" aria-labelledby="packages-title">
          <h2 id="packages-title">Što uključuje RENOVA?</h2>
          <dl>
            <div><dt>Free <small>Besplatno</small></dt><dd>Osnovna procjena i upit za klijente. Profil, pregled upita i slanje ponuda za izvođače.</dd></div>
            <div><dt>Client Premium <small>Uskoro dostupno</small></dt><dd>Detaljan plan radova, ideje za uređenje, preporuke i usporedba ponuda u osobnom PDF-u.</dd></div>
            <div><dt>Contractor Pro <small>Uskoro dostupno</small></dt><dd>Predlošci i verzije ponuda, profesionalni PDF i dokumentacija radova do primopredaje.</dd></div>
          </dl>
          <Link href="/pretplata?audience=client">Usporedi pakete <HomeArrow /></Link>
        </section>
        <section className="home-cta" aria-labelledby="home-basic-title">
          <div><span className="eyebrow">BEZ OBVEZE</span><h2 id="home-basic-title">Kreni bez pretplate.</h2><p>Pokretanje projekta, profil izvođača, upiti i osnovne ponude ne traže plaćeni paket.</p></div>
          <Link className="btn lime" href={signedIn ? "/dashboard" : "/novi-projekt"}>{signedIn ? "Otvori moj pregled" : "Započni renovaciju"} <HomeArrow /></Link>
        </section>
        <footer className="home-footer"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/pretplata?audience=client">Paketi i mogućnosti <HomeArrow /></Link><div className="home-footer-links"><Link href="/renovacija-po-gradovima">Renovacija po gradovima <HomeArrow /></Link><Link href="/o-nama">O nama <HomeArrow /></Link><SocialLinks arrow={<HomeArrow size={14} />} /></div></footer>
      </div>

      <style jsx>{`
        .home-modern{overflow:hidden}.mobile-menu-toggle{display:none}
        .space-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #dfe6dc;border-bottom:1px solid #dfe6dc}.space-tab{border-radius:0;background:transparent;color:#607067;box-shadow:none;border-right:1px solid #dfe6dc;justify-content:flex-start;gap:11px;padding:17px 15px;font-size:13px}.space-tab:last-child{border:0}.space-tab span{font-size:10px;color:#9aa69c}.space-tab.active{background:#eaf0e4;color:#244b37}
        .space-feature{display:grid;grid-template-columns:1.3fr .7fr;gap:clamp(30px,5vw,70px);align-items:center;padding-top:30px}.space-visual{height:420px;position:relative;overflow:hidden;border-radius:24px;background:#d9e2d5}.space-visual-image{position:absolute;inset:0;background-image:url('/inspiracija/1571460.webp');background-position:center;background-size:cover}.space-visual-image[data-space="1"]{background-image:url('/inspiracija/2724749.webp')}.space-visual-image[data-space="2"]{background-image:url('/inspiracija/bath.webp')}.space-visual-image[data-space="3"]{background-image:url('/inspiracija/1642125.webp')}.space-visual-caption{position:absolute;z-index:1;bottom:16px;left:16px;padding:12px 16px;background:#173f30;color:white;display:grid;gap:8px}.space-visual-caption span{font-size:10px;letter-spacing:2px;font-weight:800;color:#d9f36b}.space-visual-caption strong{font:700 27px Manrope}.space-copy{max-width:380px}.space-copy h3{font:800 clamp(28px,3.2vw,40px)/1.1 Manrope;letter-spacing:-1.6px;margin:17px 0}.space-copy p{color:#405847;line-height:1.6}
        .home-story{scroll-margin:20px}
        .home-skip{position:absolute;top:8px;left:8px;z-index:90;transform:translateY(-200%);color:#173d2e;background:#fff;padding:10px 14px;border-radius:8px}
        .home-skip:focus{transform:translateY(0);outline:2px solid #34764d;outline-offset:3px}
        .home-modern .mobile-menu-heading,.home-modern :global(a.mobile-menu-account) > span{display:none}
        .home-modern .mobile-nav-item-copy strong{font-weight:inherit}
        @media(max-width:760px){
          .mobile-menu-toggle{display:flex;width:44px;height:44px;min-height:44px;padding:10px;flex-direction:column;justify-content:center;gap:5px;border:1px solid #bdc9b8;border-radius:4px;background:none;box-shadow:none}
          .mobile-menu-toggle span{display:block;width:20px;height:2px;background:#234b3b}
          .mobile-menu-toggle[aria-expanded=true] span:first-child{transform:translateY(7px) rotate(45deg)}
          .mobile-menu-toggle[aria-expanded=true] span:nth-child(2){opacity:0}
          .mobile-menu-toggle[aria-expanded=true] span:last-child{transform:translateY(-7px) rotate(-45deg)}
          .home-modern .nav{position:relative;z-index:50;min-height:72px;height:72px}
          .home-modern .navlinks{display:none}
          .home-modern .navlinks.menu-open{
            display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px;
            position:absolute;top:100%;left:-16px;right:-16px;
            width:auto;max-height:calc(100dvh - 80px);padding:16px 16px 24px;
            background:#faf9f3;box-shadow:0 16px 20px #173f3020;overflow-y:auto;overscroll-behavior:contain;
          }
          .home-modern .mobile-menu-heading{display:block;grid-column:1/-1;color:#173f30;font:italic 1.65rem Georgia,serif;padding-bottom:16px}
          .home-modern .navlinks.menu-open>:global(a.mobile-nav-item){
            display:flex;align-items:center;min-height:52px;padding:8px 0;border-top:1px solid #bac7b5;
            font-size:.94rem;font-weight:650;line-height:1.2;color:#173f30;
          }
          .home-modern .navlinks.menu-open>:global(a.mobile-menu-account){
            grid-column:1/-1;min-height:48px;display:flex;align-items:center;justify-content:space-between;margin-top:8px
          }
          .home-modern :global(a.mobile-menu-account) > span{display:flex}
          .home-modern .navlinks.menu-open>:global(a:focus-visible){outline:2px solid #245e43;outline-offset:2px}
        }
        @media(max-width:760px) and (prefers-reduced-motion:no-preference){
          .mobile-menu-toggle span{transition:transform .18s,opacity .18s}
          .home-modern .navlinks.menu-open{animation:menu-in .18s ease-out}
          @keyframes menu-in{from{transform:translateY(-6px);opacity:.85}to{transform:none;opacity:1}}
        }

        .home-tools,.home-extras,.home-bathroom-proof,.home-cta,.home-footer{
          --forest:#173f30;--olive:#52683d;--rule:#bbc7b6;--space:clamp(42px,6vw,80px);
          color:var(--forest);
        }
        .home-tools{padding-top:var(--space)}
        .home-tools-heading{display:flex;justify-content:space-between;align-items:end;gap:6px 24px;flex-wrap:wrap;margin-bottom:24px}
        .home-tools-heading h2,.home-extras h2,.home-cta h2{
          margin:10px 0 0;letter-spacing:-.05em;color:inherit;
          font:800 clamp(1.9rem,3.45vw,2.85rem)/1.12 Manrope,Arial,sans-serif;
        }
        .home-tools .eyebrow,.home-extras .eyebrow,.home-bathroom-proof .eyebrow,.home-cta .eyebrow,.journey-no{
          color:var(--olive);font-size:.69rem;font-weight:700;letter-spacing:.13em;
        }
        .home-tools-heading>a,.home-extras :global(a:not(.btn)),.home-bathroom-actions :global(a.text-link){
          display:inline-flex;align-items:center;gap:8px;min-height:44px;color:var(--forest);
          font-size:.94rem;font-weight:700;text-decoration:underline;text-underline-offset:4px;
        }
        .home-tools-grid{
          display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 clamp(32px,5vw,70px);
          list-style:none;padding:0;margin:0;
        }
        .home-tools-grid li{display:grid;min-width:0;border-top:1px solid var(--rule)}
        .home-tools-grid :global(a.tool-link){
          display:grid;grid-template-columns:auto minmax(0,1fr) auto;
          gap:clamp(12px,1.8vw,26px);padding:26px 0;color:var(--forest);
        }
        .tool-mark{font:italic 1.35rem/1.3 Georgia,serif;color:var(--olive)}
        .tool-arrow{padding-top:5px;color:var(--olive)}
        .tool-detail{display:flex;flex-direction:column;align-items:flex-start;gap:8px}
        .tool-detail>strong{font:800 clamp(1.21rem,1.8vw,1.5rem)/1.2 Manrope,Arial,sans-serif;letter-spacing:-.035em}
        .tool-detail>span{font-size:.96rem;line-height:1.5;color:#405847;max-width:43ch}
        .tool-detail>small{font-size:.82rem;font-weight:600;color:var(--olive)}
        .home-tools-grid :global(a.tool-link:hover) strong{text-decoration:underline;text-underline-offset:4px}
        .home-tools-grid :global(a.tool-link:focus-visible){position:relative;z-index:1}

        .home-extras{margin-block:var(--space)}
        .home-extras h2{margin:0 0 20px}
        .home-disclosure{min-width:0;border-top:1px solid var(--rule)}
        .home-disclosure:last-child{border-bottom:1px solid var(--rule)}
        .home-disclosure>summary{
          display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 0;
          cursor:pointer;list-style:none;
        }
        .home-disclosure>summary::-webkit-details-marker{display:none}
        .home-disclosure>summary>span:first-child{display:grid;flex:1;grid-template-columns:1fr 1fr;align-items:center;gap:8px 24px}
        .home-disclosure>summary strong{font:800 clamp(1.08rem,1.7vw,1.38rem)/1.28 Manrope,Arial,sans-serif;letter-spacing:-.03em}
        .home-disclosure>summary small{font-size:.96rem;line-height:1.4;color:#475e4c}
        .home-disclosure-icon{position:relative;display:grid;place-items:center;flex:0 0 34px;height:34px;border:1px solid #81947c;border-radius:50%}
        .home-disclosure>summary:hover .home-disclosure-icon,.home-disclosure[open] .home-disclosure-icon{background:var(--forest);color:white}
        .home-disclosure-icon:before,.home-disclosure-icon:after{content:"";position:absolute;background:currentColor;width:13px;height:1.5px}
        .home-disclosure-icon:after{transform:rotate(90deg)}
        .home-disclosure[open] .home-disclosure-icon:after{opacity:0;transform:rotate(0deg)}
        .home-disclosure-body{padding:8px 0 clamp(28px,4vw,46px)}
        .journey-intro,.contractor-invite-copy p,.home-bathroom-proof p,.home-cta p{
          max-width:60ch;margin:0;color:#3c5546;line-height:1.55;
        }
        .chronological-grid,.chronological-contractor{list-style:none;padding:0;margin:0;display:grid}
        .chronological-grid{counter-reset:stage}
        .chronological-grid li{counter-increment:stage;display:grid;grid-template-columns:48px 1fr 2fr 1fr;gap:16px;align-items:center;padding:16px 0;border-top:1px solid var(--rule)}
        .chronological-grid li:before{content:counter(stage,decimal-leading-zero);font:italic 24px Georgia,serif;color:#506543}
        .chronological-grid h3,.chronological-grid p{margin:0;line-height:1.5}
        .chronological-grid p{color:#405847}
        @media(max-width:900px){
          .chronological-grid li{grid-template-columns:32px 1fr;gap:8px}
          .chronological-grid li>*{grid-column:2}
        }
        .journey-side{display:flex;align-items:center;flex-wrap:wrap;gap:4px 20px;margin-top:22px;padding:10px 18px;background:#e9efe2}
        .contractor-invite{
          display:grid;align-items:start;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
          gap:clamp(20px,4vw,58px);background:#f6f5ea;padding:clamp(18px,3vw,38px);margin-bottom:22px;
        }
        .pro-intro{margin-top:24px;padding-top:24px;border-top:1px solid var(--rule)}
        .pro-intro h3{margin:8px 0 16px;font:italic 400 clamp(1.7rem,2.6vw,2.25rem)/1.1 Georgia,serif;letter-spacing:-.04em}
        .pro-intro :global(a){margin-top:8px}
        .contractor-invite-actions{display:flex;align-items:center;gap:6px 20px;flex-wrap:wrap;margin:24px 0}
        .contractor-invite-copy .contractor-invite-link{font-size:.94rem}
        .chronological-contractor>li{display:grid;grid-template-columns:38px minmax(0,1fr);gap:4px 10px;padding:14px 0;border-top:1px solid var(--rule)}
        .chronological-contractor>li:first-child{padding-top:0;border:none}
        .chronological-contractor>li:last-child{padding-bottom:0}
        .chronological-contractor>li>span{grid-row:span 2;font:italic 1.7rem/1 Georgia,serif;color:var(--olive)}
        .chronological-contractor strong{font:800 1.04rem/1.26 Manrope,Arial,sans-serif;letter-spacing:-.02em}
        .chronological-contractor small{font-size:.93rem;line-height:1.45;color:#405847}
        .home-extras .space-tab,.home-extras .space-tab:hover{
          min-height:48px;color:var(--forest);transform:none;box-shadow:none;transition:none;font-size:.94rem;
        }
        .home-extras .space-tab span{color:inherit}
        .home-extras .space-tab:hover{background:#e9efe2}
        .home-extras .space-tab.active{background:var(--forest);color:#fff}
        .home-disclosure .space-visual{height:clamp(210px,30vw,368px);border-radius:4px}
        .space-copy p{color:#405847}
        .home-bathroom-proof,.home-cta{
          display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);align-items:center;
          gap:24px clamp(24px,5vw,64px);padding:clamp(26px,4vw,54px);
        }
        .home-bathroom-proof{grid-template-columns:1fr 1fr;gap:16px 7%;padding:72px 0;border-bottom:1px solid var(--rule)}
        .home-bathroom-proof>div:nth-child(2){align-self:end}
        .home-bathroom-proof h2{margin:16px 0;font:italic 400 clamp(2.2rem,4vw,3.55rem)/1.04 Georgia,serif;letter-spacing:-.05em}
        .offer-editorial-art{grid-column:2;grid-row:1/3;background:#e4e9dc;display:grid;place-items:center;padding:48px 24px}
        .sample-sheet{width:90%;max-width:384px;color:#173f30;background:#fffef7;padding:32px;transform:rotate(3deg);box-shadow:0 12px 28px #18342714}
        .sample-sheet header{display:flex;align-items:center;justify-content:space-between;font:italic 24px Georgia,serif;margin-bottom:24px}
        .sample-sheet header span{font:600 .72rem "DM Sans"}
        .sample-sheet table{width:100%;border-collapse:collapse;font-size:.88rem;text-align:right}
        .sample-sheet th,.sample-sheet td{padding:12px 0;border-top:1px solid #bac9b6}
        .sample-sheet th:first-child{text-align:left}
        .sample-sheet tbody tr:last-child td:last-child{color:#8e4428;text-decoration:underline;text-underline-offset:4px}
        @media(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference){
          .sample-sheet{transform:perspective(900px) rotate(3deg) rotateX(var(--offer-rotate-x,0deg)) rotateY(var(--offer-rotate-y,0deg));transition:transform .18s ease-out}
        }
        @media(max-width:800px){
          .offer-editorial-art{grid-row:auto;grid-column:auto;padding:32px 16px}
          .sample-sheet{padding:16px;width:96%}
          .sample-sheet header{font-size:20px}
          .sample-sheet table{font-size:.77rem}
        }
        .home-bathroom-actions{align-self:start;display:grid;justify-items:start;gap:6px}
        .home-extras :global(a.btn),.home-bathroom-proof :global(a.btn),.home-cta :global(a.btn){
          background:var(--forest);color:#fff;box-shadow:none;transform:none;min-height:48px;
          padding:14px 20px;border-radius:5px;line-height:1.35;text-align:center;gap:12px;
        }
        .home-extras :global(a.btn:hover),.home-bathroom-proof :global(a.btn:hover){background:#295640}
        .home-cta{position:relative;background:#173f30;color:white;padding-bottom:clamp(42px,5vw,64px)}
        .home-cta .eyebrow{color:#dceba9}
        .home-cta p{margin-top:14px;color:#f1f4e8}
        .home-cta :global(a.btn.lime){background:#dceba9;color:var(--forest)}
        .home-cta :global(a.btn.lime:hover){background:#ecf8c1}
        .home-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-block:32px;font-size:.93rem}
        .home-footer-links{display:flex;align-items:center;flex-wrap:wrap;gap:0 16px}
        .home-footer-links :global(a){gap:6px;font-weight:700;min-height:44px;display:inline-flex;align-items:center}
        .home-story:focus-visible,.home-story :global(a:focus-visible),.home-story button:focus-visible,
        .home-disclosure summary:focus-visible,.home-bathroom-proof :global(a:focus-visible),.home-footer :global(a:focus-visible){
          outline:3px solid #185c3e;outline-offset:3px;
        }
        .home-cta :global(a:focus-visible){outline:3px solid white;outline-offset:4px}
        @media(max-width:1000px){
          .chronological-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
          .space-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}
          .space-tab:nth-child(2){border-right:0}
          .space-tab:nth-child(-n+2){border-bottom:1px solid #bac7b5}
        }
        @media(max-width:800px){
          .home-disclosure>summary>span:first-child,.contractor-invite,.space-feature,.home-bathroom-proof,.home-cta{grid-template-columns:minmax(0,1fr)}
          .home-cta :global(a.btn){justify-self:start}
          .home-footer>span{order:3;width:100%}
          .home-disclosure>summary{padding:18px 0}
          .home-disclosure>summary small{font-size:.9rem}
          .space-feature{gap:20px}
        }
        @media(max-width:640px){
          .home-tools-grid,.chronological-grid{grid-template-columns:minmax(0,1fr)}
          .home-tools-grid :global(a.tool-link){padding:21px 0}
          .tool-mark{font-size:1.12rem}
          .tool-detail{gap:6px}
          .tool-detail>span{font-size:.93rem}
          .journey-side strong{width:100%}
          .home-extras .space-tab{font-size:.85rem;padding:12px 8px;gap:6px}
          .space-visual-caption{left:14px;bottom:14px}
          .space-visual-caption strong{font-size:1.35rem}
          .home-cta{padding-inline:18px;gap:18px}
          .home-bathroom-proof{gap:14px}
        }
        @media(prefers-reduced-motion:no-preference){
          .home-disclosure-icon,.home-extras .space-tab{transition:background-color .16s,color .16s}
          .home-disclosure-icon:after{transition:transform .18s ease,opacity .18s ease}
          .home-extras .space-tab:active{transform:scale(.97)}
          .home-extras .space-tab{transition:background-color .16s,color .16s,transform .12s}
          .tool-arrow{transition:transform .16s ease}
          .home-tools-grid :global(a.tool-link:focus-visible) .tool-arrow,
          .home-tools-grid :global(a.tool-link:hover) .tool-arrow{transform:translate(2px,-2px)}
          .home-disclosure .space-visual-image{animation:renova-space-in .24s cubic-bezier(.2,.7,.25,1) both}
          @keyframes renova-space-in{from{opacity:.64}to{opacity:1}}
        }
        @media(prefers-reduced-motion:reduce){
          .home-extras :global(a),.home-bathroom-proof :global(a),.home-cta :global(a),.home-footer :global(a){transition:none!important;transform:none!important}
        }

        .home-modern .nav > :global(a.logo){
          display:inline-flex;align-items:center;flex:none;white-space:nowrap;min-height:44px;
        }
        @media(min-width:761px){
          .home-modern .nav{height:auto;padding-block:16px}
          .home-modern .navlinks > :global(a){display:inline-flex;align-items:center;min-height:44px}
        }
        @media(min-width:1101px){
          .home-modern .navlinks > :global(a.how-link){display:none}
          .home-modern .navlinks{gap:8px clamp(12px,1.65vw,24px)}
        }
        @media(min-width:1180px){
          .home-modern .nav{flex-wrap:nowrap;gap:14px}
          .home-modern .navlinks{flex:1;min-width:0;flex-wrap:nowrap;align-items:center}
          .home-modern .navlinks > :global(a){white-space:nowrap;font-size:14px}
          .home-modern .navlinks > :global(a.mobile-menu-account){padding-inline:13px;margin-left:4px}
        }
        @media(min-width:761px) and (max-width:1100px){
          .home-modern .nav{display:grid;grid-template-columns:1fr;gap:8px;padding:12px 0}
          .home-modern .navlinks{justify-content:space-between;gap:8px;flex-wrap:wrap}
          .home-modern .navlinks > :global(a){font-size:.84rem}
          .home-modern .navlinks > :global(a.mobile-menu-account){position:absolute;top:12px;right:0}
        }
        .cinema-hero{
          --ink:#173f30;--leaf:#314d31;--line:#bbc5b0;--linen:#f6f5ea;
          color:var(--ink);background:var(--linen);border-bottom:1px solid var(--line);
        }
        .hero-scene{position:relative;isolation:isolate;background:var(--linen)}
        .hero-scene :global(.hero-photo){object-fit:cover;object-position:50% 9%;opacity:.94;z-index:-2}
        .hero-scene .wrap{
          display:grid;align-items:center;
          min-height:clamp(552px,44vw,728px);padding-block:64px;
        }
        .editorial-copy{max-width:48%}
        .cinema-kicker,.editorial-copy small,.editorial-plan summary small{
          font:700 .69rem/16px "DM Sans",sans-serif;letter-spacing:.14em;
        }
        .cinema-kicker{display:flex;align-items:center;gap:16px}
        .cinema-kicker span{position:relative;width:40px;height:1px;background:currentColor}
        .cinema-kicker span:before,.cinema-kicker span:after{
          content:"";position:absolute;top:-5px;height:11px;width:2px;background:currentColor;transform:skew(-32deg)
        }
        .cinema-kicker span:before{left:5px}
        .cinema-kicker span:after{right:5px}
        .editorial-copy h1{
          margin:24px 0;color:inherit;font:800 clamp(3rem,5.85vw,5rem)/1.02 Manrope,Arial,sans-serif;
          letter-spacing:-.064em;overflow-wrap:break-word;
        }
        .editorial-copy h1 em{
          display:inline-block;margin-top:8px;color:var(--leaf);
          font:italic 400 .78em/1.06 "Times New Roman",Georgia,serif;letter-spacing:-.046em;
        }
        .editorial-copy p{
          color:#294739;max-width:40ch;margin:0;font-size:1.125rem;line-height:1.55;text-wrap:balance;
        }
        .hero-actions{display:flex;flex-wrap:wrap;gap:8px 32px;align-items:center;margin-top:32px}
        .editorial-copy :global(a.hero-entry-primary){
          display:inline-flex;align-items:center;gap:12px;min-height:60px;background:var(--ink);color:white;
          padding:12px 24px;border-radius:5px;font:750 1rem/1.35 Manrope,Arial,sans-serif;
        }
        .hero-actions :global(a.hero-entry-primary span){display:flex;margin-left:12px}
        .hero-guide{display:inline-flex;gap:8px;align-items:center;min-height:48px;font-weight:650}
        .hero-guide:hover{text-decoration:underline;text-underline-offset:5px}
        .editorial-copy small.hero-note{display:block;font:550 .9rem/1.4 "DM Sans",sans-serif;letter-spacing:0;margin-top:12px}
        .editorial-copy :global(a.hero-entry-primary:hover){background:#28563f}
        .editorial-grid{padding-block:32px}
        .hero-entry-budget{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
        .hero-entry-budget > :global(a){
          display:flex;align-items:center;gap:16px;min-height:56px;padding:8px clamp(16px,2vw,32px);border-left:1px solid var(--line);
          color:#224635;font:750 1.05rem/1.35 Manrope,Arial,sans-serif;letter-spacing:-.025em;
        }
        .hero-entry-budget > :global(a:first-child){padding-left:0;border-left:none}
        .hero-entry-budget > :global(a:last-child){padding-right:0}
        .hero-entry-budget :global(svg:first-child){flex:none;width:40px;height:40px}
        .hero-entry-budget :global(svg:last-child){margin-left:auto}
        .hero-entry-budget > :global(a:hover),.editorial-plan summary:hover strong{text-decoration:underline;text-underline-offset:4px}
        .cinema-hero :global(a:focus-visible),.editorial-plan summary:focus-visible,
        .home-modern .nav :global(:focus-visible){outline:3px solid #245e43;outline-offset:4px}
        .editorial-plan{color:#173f30;border-top:1px solid #bbc5b0;padding-top:16px;--leaf:#405d3a}
        .plan-cover{
          display:flex;align-items:center;gap:24px;min-height:112px;
          margin:0;font:inherit;color:inherit;letter-spacing:inherit;
        }
        .plan-drawing{display:block;width:128px;height:auto}
        .editorial-plan summary{display:block;list-style:none;cursor:pointer}
        .plan-caption{flex:1;display:flex;align-items:center;justify-content:space-between;gap:16px}
        .editorial-plan summary::-webkit-details-marker{display:none}
        .editorial-plan summary small{color:var(--leaf);display:block}
        .editorial-plan summary strong{font:italic 400 clamp(1.45rem,2.2vw,2rem)/1.1 "Times New Roman",Georgia,serif;letter-spacing:-.035em}
        .plan-toggle{display:grid;place-items:center;flex:0 0 48px;height:48px;border:1px solid #84967a;border-radius:50%}
        .plan-toggle:before,.plan-toggle:after{content:"";grid-area:1/1;width:16px;height:1.5px;background:currentColor}
        .plan-toggle:after{transform:rotate(90deg)}
        .editorial-plan details[open] .plan-toggle:after{display:none}
        .editorial-plan ol{list-style:none;padding:0;margin:16px 0 0}
        .editorial-plan li{border-top:1px solid var(--line);display:flex;gap:16px;padding:16px 0}
        .editorial-plan li b{font-size:.875rem;color:var(--leaf)}
        .editorial-plan li small{display:block;margin-top:4px;line-height:1.4}
        .home-modern{background:#faf9f3}
        .home-modern .nav :global(a.mobile-menu-account){border-radius:5px;box-shadow:none;padding-inline:20px}
        .guide-layout{display:grid;grid-template-columns:1fr 1fr;gap:7%;align-items:center;padding-block:80px 48px}
        .guide-photo{position:relative;align-self:stretch;min-height:448px}
        .guide-photo :global(img){object-fit:cover;object-position:45% center}
        .home-extras.guide-steps{padding:0;margin:0}
        .packages{padding-bottom:64px;color:#173f30}
        .packages h2{margin:0 0 24px;font:800 clamp(1.9rem,3.45vw,2.85rem)/1.12 Manrope,sans-serif;letter-spacing:-.05em}
        .packages dl{margin:0 0 8px;border-bottom:1px solid #bbc7b6}
        .packages dl div{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;border-top:1px solid #bbc7b6;padding:24px 0}
        .packages dt{display:flex;align-items:baseline;gap:8px 24px;flex-wrap:wrap;font:750 1.2rem Manrope,sans-serif}
        .packages small{color:#4c633b;font:600 .9rem "DM Sans",sans-serif}
        .packages dd{margin:0;line-height:1.5}
        .packages :global(a){font-weight:700;display:inline-flex;gap:8px;align-items:center;min-height:48px;text-decoration:underline;text-underline-offset:4px}
        @media(max-width:1100px){
          .hero-entry-budget > :global(a){gap:8px;font-size:.95rem}
          .editorial-copy p{font-size:1rem}
          .hero-guide{display:none}
          .plan-drawing{width:96px}
          .plan-cover,.plan-caption{gap:16px}
        }
        @media(max-width:960px){
          .hero-entry-budget{grid-template-columns:repeat(2,minmax(0,1fr))}
          .hero-entry-budget > :global(a:nth-child(odd)){border-left:none;padding-left:0}
          .hero-entry-budget > :global(a:nth-child(even)){padding-right:0}
          .editorial-grid{padding-block:16px}
        }
        @media(max-width:800px){
          .hero-scene{background:#123124;color:#fffef5}
          .hero-scene :global(.hero-photo){object-position:89% 50%;opacity:.36}
          .hero-scene .wrap{min-height:512px;padding-block:48px}
          .editorial-copy{max-width:75%}
          .editorial-copy h1{font-size:clamp(2.5rem,8vw,3.75rem)}
          .editorial-copy h1 em,.cinema-kicker{color:#f3eed0}
          .editorial-copy p{color:white;line-height:1.5}
          .editorial-copy :global(a.hero-entry-primary){background:var(--linen);color:#173f30}
          .editorial-copy :global(a.hero-entry-primary:hover){background:#e6efcf}
          .editorial-copy :global(a.hero-entry-primary:focus-visible){outline-color:white}
          .guide-layout,.packages dl div{grid-template-columns:1fr}
          .guide-layout{gap:32px;padding:48px 0 24px}
          .guide-photo{min-height:160px;aspect-ratio:1.7;width:100%}
          .home-bathroom-proof{padding-top:48px}
          .packages{padding-bottom:40px}
        }
        @media(max-width:560px){
          .hero-scene .wrap{align-items:center;min-height:496px;padding-block:48px 72px}
          .editorial-copy{max-width:none}
          .editorial-copy h1{font-size:clamp(2.375rem,12.3vw,3.75rem);margin:16px 0 24px}
          .editorial-copy :global(a.hero-entry-primary){padding-inline:20px;min-height:56px}
          .hero-entry-budget{grid-template-columns:1fr}
          .hero-entry-budget > :global(a){min-height:64px;gap:16px;border:0;border-bottom:1px solid var(--line);padding:8px 0;font-size:1rem}
          .hero-entry-budget > :global(a:last-child){border:0}
          .hero-entry-budget :global(svg:first-child){width:32px;height:32px}
          .editorial-grid{padding-block:8px}
          .plan-cover{min-height:96px}
          .plan-drawing{width:28%}
          .plan-caption{gap:8px}
          .editorial-plan summary small{font-size:.625rem;letter-spacing:.08em}
        }
        @supports (animation-timeline:view()){
          @media(prefers-reduced-motion:no-preference){
            .guide-photo,.home-tools-heading,.packages h2{animation:appear linear both;animation-timeline:view();animation-range:entry 0% entry 75%}
            @keyframes appear{from{opacity:.68;transform:translateY(12px)}to{opacity:1;transform:none}}
          }
        }
        @media(prefers-reduced-motion:no-preference){
          .editorial-copy :global(a.hero-entry-primary){transition:background-color .16s}
          .editorial-copy :global(a) > span:last-child,.hero-entry-budget :global(svg:last-child){transition:transform .16s ease-out}
          .editorial-copy :global(a:hover) > span:last-child{transform:translateX(4px)}
          .hero-entry-budget :global(a:hover svg:last-child){transform:translate(2px,-2px)}
          .hero-entry-budget :global(a[href^="#"]:hover svg:last-child){transform:translateY(2px)}
        }
        @media(prefers-reduced-motion:reduce){
          .home-modern .nav :global(a),.home-modern .nav button,.cinema-hero :global(a){transition:none!important;transform:none!important}
        }
      `}</style>
    </main>
  );
}
