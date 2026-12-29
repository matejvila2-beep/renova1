"use client";

import Link from "next/link";
import HomeNextStep from "./home-next-step";
import {SocialLinks} from "./social-links";
import {renovationTools} from "@/lib/renovation-tools";
import {inspirationRoomHref} from "@/lib/inspiration-room";
import { useEffect, useRef, useState } from "react";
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

      <section className="cinema-hero" aria-labelledby="glavni-sadrzaj">
        <div className="wrap editorial-grid">
          <div className="editorial-copy">
            <div className="cinema-kicker"><span aria-hidden="true" /> PLAN RENOVACIJE</div>
            <h1 id="glavni-sadrzaj" tabIndex={-1}>Prvo isplaniraj radove.<br /><em>Onda zovi majstora.</em></h1>
            <p>Provjeri raspon cijena po gradu i složi što ulazi u radove. Korisno i ako već imaš svog majstora.</p>
            <div className="hero-entry" aria-label="Odaberi kako želiš krenuti">
              <Link className="hero-entry-card hero-entry-primary" href="/kalkulator">
                <span><small>BEZ PRIJAVE</small><strong>Otvori kalkulator</strong></span>
                <span aria-hidden="true">↗</span>
              </Link>
              <Link className="hero-entry-card hero-entry-secondary" href="/novi-projekt">
                <span><small>ZA KLIJENTE</small><strong>Započni renovaciju</strong></span>
                <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className="hero-entry-budget">
              <Link href="/pilot/osijek-kupaonica/usporedba">Usporedi ponude <span aria-hidden="true">↗</span></Link>
              <Link href="/radim-sam">Radim sam <span aria-hidden="true">↗</span></Link>
              <a href="#za-izvodace" onClick={()=>revealHomeSection("za-izvodace")}>Za izvođače <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <aside className="editorial-plan" aria-labelledby="renova-example-title">
            <details>
              <summary aria-labelledby="renova-example-label renova-example-title">
                <h2 className="plan-cover" aria-labelledby="renova-example-title">
                  <img className="plan-drawing" src="/renova-kupaonica.svg" width="620" height="540" alt="" />
                  <span className="plan-caption">
                    <span><small id="renova-example-label">OGLEDNI PLAN</small><strong id="renova-example-title">Renovacija kupaonice</strong></span>
                    <span className="plan-toggle" aria-hidden="true" />
                  </span>
                </h2>
              </summary>
              <ol>
                <li><b>01</b><span><strong>Opseg radova</strong><small>Što ostaje, a što se mijenja</small></span></li>
                <li><b>02</b><span><strong>Procjena budžeta</strong><small>Raspon i izvor cijene po stavci</small></span></li>
                <li><b>03</b><span><strong>Ponuda izvođača</strong><small>Što je uključeno, a što nedostaje</small></span></li>
              </ol>
            </details>
          </aside>
        </div>
        <div className="wrap cinema-bottom"><span>OD PRVE MJERE DO ZAVRŠETKA</span><span>POMAKNI PREMA DOLJE <b aria-hidden="true">↓</b></span></div>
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
        </section>
        <footer className="home-footer"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><span>Bolji prostor počinje dobrom idejom.</span><div className="home-footer-links"><Link href="/o-nama">O nama ↗</Link><SocialLinks /></div></footer>
      </div>

      <style jsx>{`
        .home-modern{overflow:hidden}.mobile-menu-toggle{display:none}
        .space-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #dfe6dc;border-bottom:1px solid #dfe6dc}.space-tab{border-radius:0;background:transparent;color:#607067;box-shadow:none;border-right:1px solid #dfe6dc;justify-content:flex-start;gap:11px;padding:17px 15px;font-size:13px}.space-tab:last-child{border:0}.space-tab span{font-size:10px;color:#9aa69c}.space-tab b{margin-left:auto;color:#8da16a}.space-tab.active{background:#eaf0e4;color:#244b37}
        .space-feature{display:grid;grid-template-columns:1.3fr .7fr;gap:clamp(30px,5vw,70px);align-items:center;padding-top:30px}.space-visual{height:420px;position:relative;overflow:hidden;border-radius:24px;background:#d9e2d5}.space-visual-image{position:absolute;inset:0;background-image:url('https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1400');background-position:center;background-size:cover}.space-visual-image[data-space="1"]{background-image:url('https://images.pexels.com/photos/2724749/pexels-photo-2724749.jpeg?auto=compress&cs=tinysrgb&w=1400')}.space-visual-image[data-space="2"]{background-image:url('https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1400&q=85')}.space-visual-image[data-space="3"]{background-image:url('https://images.pexels.com/photos/1642125/pexels-photo-1642125.jpeg?auto=compress&cs=tinysrgb&w=1400')}.space-visual:after{content:"";position:absolute;inset:35% 0 0;background:linear-gradient(transparent,rgba(9,24,17,.65))}.space-visual-caption{position:absolute;z-index:1;bottom:26px;left:28px;color:white;display:grid;gap:8px}.space-visual-caption span{font-size:10px;letter-spacing:2px;font-weight:800;color:#d9f36b}.space-visual-caption strong{font:700 27px Manrope}.space-copy{max-width:380px}.space-copy h3{font:800 clamp(28px,3.2vw,40px)/1.1 Manrope;letter-spacing:-1.6px;margin:17px 0}.space-copy p{color:#405847;line-height:1.6}
        @media(max-width:760px){.mobile-menu-toggle{display:flex;width:44px;height:44px;min-height:44px;padding:10px;flex-direction:column;justify-content:center;gap:5px;border:1px solid #dfe6dc;border-radius:12px;background:#fff;box-shadow:none}.mobile-menu-toggle span{display:block;width:19px;height:2px;background:#234b3b;border-radius:2px}.home-modern .nav{position:relative;z-index:10}.home-modern .navlinks{display:none;position:absolute;top:calc(100% - 2px);left:0;right:0;width:100%;padding:12px;background:#fff;border:1px solid #e1e8df;border-radius:16px;box-shadow:0 18px 40px rgba(24,52,39,.14);flex-direction:column;align-items:stretch;gap:4px;overflow:visible}.home-modern .navlinks.menu-open{display:flex}.home-modern .navlinks a{padding:11px 12px;border-radius:9px}.home-modern .navlinks a:hover{background:#f1f5ed}.home-modern .navlinks .btn{margin-top:5px;justify-content:center}}



        .home-story{scroll-margin:20px}
        .home-skip{position:absolute;top:8px;left:8px;z-index:90;transform:translateY(-200%);color:#173d2e;background:#fff;padding:10px 14px;border-radius:8px}
        .home-skip:focus{transform:translateY(0);outline:2px solid #34764d;outline-offset:3px}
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
          display:grid;grid-template-columns:repeat(3,minmax(0,1fr));list-style:none;
          padding:0;margin:0;border-block:1px solid var(--rule);
        }
        .home-tools-grid li{display:grid;min-width:0}
        .home-tools-grid li:nth-child(n+4){border-top:1px solid var(--rule)}
        .home-tools-grid li:not(:nth-child(3n+1)){border-left:1px solid var(--rule)}
        .home-tools-grid :global(a.tool-link){
          display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr;
          gap:22px 8px;padding:clamp(18px,2.4vw,32px);color:var(--forest);
        }
        .tool-mark,.tool-arrow{font-size:1.4rem;line-height:1.2;color:var(--olive)}
        .tool-arrow{grid-area:1/2}
        .tool-detail{display:flex;flex-direction:column;grid-column:1/-1;gap:8px}
        .tool-detail>strong{font:800 clamp(1.21rem,1.8vw,1.5rem)/1.2 Manrope,Arial,sans-serif;letter-spacing:-.035em}
        .tool-detail>span{font-size:.96rem;line-height:1.5;color:#405847}
        .tool-detail>small{margin-top:auto;padding-top:12px;font-size:.8rem;font-weight:700;color:var(--olive)}
        .home-tools-grid :global(a.tool-link:hover){background:#eaf0e3}
        .home-tools-grid li[data-tool="calculator"] :global(a.tool-link){background:var(--forest);color:#fff}
        .home-tools-grid li[data-tool="calculator"] :global(a.tool-link:hover){background:#27563e}
        .home-tools-grid li[data-tool="calculator"] .tool-detail>span{color:#f3f5ea}
        .home-tools-grid li[data-tool="calculator"] .tool-mark,
        .home-tools-grid li[data-tool="calculator"] .tool-arrow,
        .home-tools-grid li[data-tool="calculator"] .tool-detail>small{color:#dceba9}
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
        .home-disclosure[open] .home-disclosure-icon:after{display:none}
        .home-disclosure-body{padding:8px 0 clamp(28px,4vw,46px)}
        .journey-intro,.contractor-invite-copy p,.home-bathroom-proof p,.home-cta p{
          max-width:60ch;margin:0;color:#3c5546;line-height:1.55;
        }
        .chronological-grid,.chronological-contractor{list-style:none;padding:0;margin:0;display:grid}
        .chronological-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;margin-top:24px}
        .journey-card{display:flex;flex-direction:column;align-items:start;min-width:0;padding:20px 0 0;border-top:1px solid var(--rule)}
        .journey-card h3{margin:12px 0 6px;font:800 1.23rem/1.25 Manrope,Arial,sans-serif;letter-spacing:-.03em}
        .journey-card p{margin:0 0 8px;line-height:1.5;color:#405847;flex:1}
        .journey-side{display:flex;align-items:center;flex-wrap:wrap;gap:4px 20px;margin-top:22px;padding:10px 18px;background:#e9efe2}
        .contractor-invite{
          display:grid;align-items:start;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
          gap:clamp(20px,4vw,58px);background:#f6f5ea;padding:clamp(18px,3vw,38px);margin-bottom:22px;
        }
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
        .home-extras .space-tab span,.home-extras .space-tab b{color:inherit}
        .home-extras .space-tab:hover{background:#e9efe2}
        .home-extras .space-tab.active{background:var(--forest);color:#fff}
        .home-disclosure .space-visual{height:clamp(210px,30vw,368px);border-radius:4px}
        .space-copy p{color:#405847}
        .home-bathroom-proof,.home-cta{
          display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);align-items:center;
          gap:24px clamp(24px,5vw,64px);padding:clamp(26px,4vw,54px);
        }
        .home-bathroom-proof{background:#f6f5ea;border-top:1px solid var(--rule)}
        .home-bathroom-proof h3{margin:12px 0;font:italic 400 clamp(1.9rem,3vw,2.6rem)/1.1 "Times New Roman",Georgia,serif;letter-spacing:-.04em}
        .home-bathroom-actions{display:grid;justify-items:start;gap:6px}
        .home-extras :global(a.btn),.home-bathroom-proof :global(a.btn),.home-cta :global(a.btn){
          background:var(--forest);color:#fff;box-shadow:none;transform:none;min-height:48px;
          padding:14px 20px;border-radius:5px;line-height:1.35;text-align:center;
        }
        .home-extras :global(a.btn:hover),.home-bathroom-proof :global(a.btn:hover){background:#295640}
        .home-cta{position:relative;background:#173f30;color:white;padding-bottom:clamp(42px,5vw,64px)}
        .home-cta:after{
          content:"";position:absolute;inset:auto 4% 0;height:12px;opacity:.45;
          background:repeating-linear-gradient(90deg,#dceba9 0 1px,transparent 1px 60px),
            repeating-linear-gradient(90deg,#dceba9 0 1px,transparent 1px 12px) bottom/100% 5px no-repeat;
        }
        .home-cta .eyebrow{color:#dceba9}
        .home-cta p{margin-top:14px;color:#f1f4e8}
        .home-cta :global(a.btn.lime){background:#dceba9;color:var(--forest)}
        .home-cta :global(a.btn.lime:hover){background:#ecf8c1}
        .home-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-block:32px;font-size:.93rem}
        .home-footer-links{display:flex;align-items:center;flex-wrap:wrap;gap:0 16px}
        .home-footer-links :global(a){font-weight:700;min-height:44px;display:inline-flex;align-items:center}
        .home-story:focus-visible,.home-story :global(a:focus-visible),.home-story button:focus-visible,
        .home-disclosure summary:focus-visible,.home-bathroom-proof :global(a:focus-visible),.home-footer :global(a:focus-visible){
          outline:3px solid #185c3e;outline-offset:3px;
        }
        .home-cta :global(a:focus-visible){outline:3px solid white;outline-offset:4px}
        @media(min-width:641px) and (max-width:960px){
          .home-tools-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
          .home-tools-grid li:not(:nth-child(3n+1)){border-left:none}
          .home-tools-grid li:nth-child(2n){border-left:1px solid var(--rule)}
          .home-tools-grid li:nth-child(n+3){border-top:1px solid var(--rule)}
        }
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
          .home-tools-grid li:not(:nth-child(3n+1)){border-left:none}
          .home-tools-grid li+li{border-top:1px solid var(--rule)}
          .home-tools-grid :global(a.tool-link){grid-template-columns:23px minmax(0,1fr) auto;grid-template-rows:auto;gap:12px;padding:20px 4px}
          .home-tools-grid li[data-tool="calculator"] :global(a.tool-link){padding-inline:12px}
          .tool-mark,.tool-arrow{font-size:1.16rem}
          .tool-arrow{grid-area:auto}
          .tool-detail{grid-column:auto;gap:5px}
          .tool-detail>small{padding-top:2px}
          .tool-detail>span{font-size:.93rem}
          .journey-side strong{width:100%}
          .home-extras .space-tab{font-size:.85rem;padding:12px 8px;gap:6px}
          .space-tab b{display:none}
          .space-visual-caption{left:14px;bottom:14px}
          .space-visual-caption strong{font-size:1.35rem}
          .home-bathroom-proof,.home-cta{padding-inline:18px;gap:18px}
        }
        @media(prefers-reduced-motion:no-preference){
          .home-tools-grid :global(a.tool-link),.home-disclosure-icon,.home-extras .space-tab{transition:background-color .16s,color .16s}
          .tool-arrow{transition:transform .16s ease}
          .home-tools-grid :global(a.tool-link:hover) .tool-arrow{transform:translate(2px,-2px)}
        }
        @media(prefers-reduced-motion:reduce){
          .home-extras :global(a),.home-bathroom-proof :global(a),.home-cta :global(a),.home-footer :global(a){transition:none!important;transform:none!important}
        }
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
        }

        @media(min-width:1180px){
          .home-modern .nav{flex-wrap:nowrap;gap:14px}
          .home-modern .nav > :global(a.logo){display:inline-block;flex:none;white-space:nowrap}
          .home-modern .navlinks{flex:1;min-width:0;flex-wrap:nowrap;align-items:center;gap:clamp(8px,1vw,17px)}
          .home-modern .navlinks > :global(a){white-space:nowrap;font-size:14px}
          .home-modern .navlinks > :global(a.mobile-menu-account){padding-inline:13px;margin-left:4px}
        }
        .cinema-hero{
          color:#183e30;
          background:#f6f5ea;
          border-block:1px solid #d5dacb;
        }
        .editorial-grid{
          display:grid;
          grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);
          column-gap:4%;
          padding-block:clamp(38px,5vw,76px) clamp(30px,4vw,58px);
        }
        .editorial-copy{padding-top:clamp(0px,1vw,16px)}
        .cinema-kicker,.cinema-bottom,.hero-entry small,.editorial-plan summary small{
          font:700 .69rem/1.35 "DM Sans",sans-serif;
          letter-spacing:.14em;
        }
        .cinema-kicker{display:flex;align-items:center;gap:12px}
        .cinema-kicker span{position:relative;width:38px;height:1px;background:currentColor}
        .cinema-kicker span:before,.cinema-kicker span:after{
          content:"";position:absolute;top:-5px;height:11px;width:2px;background:currentColor;transform:skew(-32deg)
        }
        .cinema-kicker span:before{left:5px}
        .cinema-kicker span:after{right:5px}
        .editorial-copy h1{
          margin:clamp(20px,2vw,32px) 0 22px;
          color:inherit;
          font:800 clamp(3rem,6.35vw,5.25rem)/1.02 Manrope,Arial,sans-serif;
          letter-spacing:-.068em;
          overflow-wrap:break-word;
        }
        .editorial-copy h1 em{
          display:inline-block;
          margin-top:.12em;
          font:italic 400 .765em/1.06 "Times New Roman",Georgia,serif;
          letter-spacing:-.047em;
          color:#52683d;
        }
        .editorial-copy p{
          color:#3e5549;max-width:44ch;margin:0;
          font-size:clamp(1rem,1.4vw,1.18rem);line-height:1.55;text-wrap:pretty;
        }
        .hero-entry{display:flex;align-items:center;flex-wrap:wrap;gap:12px clamp(16px,2.4vw,32px);margin-top:30px}
        .hero-entry > :global(a.hero-entry-card){
          display:inline-flex;align-items:center;justify-content:space-between;gap:16px;
          color:inherit;font-weight:700;min-height:60px;
        }
        .hero-entry > :global(a.hero-entry-primary){
          background:#173f30;color:#fff;padding:14px 22px;border-radius:6px;gap:clamp(20px,3vw,44px);
        }
        .hero-entry small,.hero-entry strong{display:block}
        .hero-entry small{font-size:.61rem;letter-spacing:.11em;margin-bottom:3px;color:#51654e}
        .hero-entry strong{font-size:clamp(.93rem,1.25vw,1.06rem);line-height:1.25}
        .hero-entry > :global(a) > span:last-child{font-size:1.38rem;line-height:1}
        .hero-entry > :global(a.hero-entry-primary) small,.hero-entry > :global(a.hero-entry-primary) > span:last-child{color:#dceba9}
        .hero-entry-budget{display:flex;flex-wrap:wrap;gap:0 clamp(12px,1.7vw,23px);margin-top:10px}
        .hero-entry-budget > :global(a){
          display:inline-flex;align-items:center;gap:5px;min-height:44px;
          font-size:.875rem;font-weight:600;color:#354f40;
        }
        .hero-entry-budget span{color:#52683d}
        .hero-entry > :global(a.hero-entry-primary:hover){background:#28563f}
        .hero-entry > :global(a.hero-entry-secondary:hover) strong,.hero-entry-budget > :global(a:hover),
        .editorial-plan summary:hover strong{text-decoration:underline;text-underline-offset:4px}
        .cinema-hero :global(a:focus-visible),.editorial-plan summary:focus-visible,
        .home-modern .nav :global(:focus-visible){outline:3px solid #245e43;outline-offset:4px}
        .plan-cover{margin:0;font:inherit;color:inherit;letter-spacing:inherit}
        .plan-drawing{display:block;width:100%;height:auto;margin:0 auto 12px}
        .editorial-plan summary{display:block;list-style:none;cursor:pointer}
        .plan-caption{
          display:flex;align-items:center;justify-content:space-between;gap:10px;
          padding:13px 0;margin-inline:5%;border-block:1px solid #b5c1ad;
        }
        .editorial-plan summary::-webkit-details-marker{display:none}
        .editorial-plan summary small{color:#52683d;font-size:.62rem;display:block;margin-bottom:3px}
        .editorial-plan summary strong{font:700 1.1rem/1.3 Manrope,Arial,sans-serif;letter-spacing:-.03em}
        .plan-toggle{display:grid;place-items:center;flex:0 0 32px;height:32px;border:1px solid #84967a;border-radius:50%}
        .plan-toggle:before,.plan-toggle:after{content:"";grid-area:1/1;width:13px;height:1.5px;background:currentColor}
        .plan-toggle:after{transform:rotate(90deg)}
        .editorial-plan details[open] .plan-toggle:after{display:none}
        .editorial-plan ol{list-style:none;padding:0;margin:0 5%}
        .editorial-plan li{border-top:1px solid #cdd3c1;display:flex;gap:14px;padding:12px 0}
        .editorial-plan li:first-child{border:0}
        .editorial-plan li b{font-size:.78rem;color:#52683d;padding-top:3px}
        .editorial-plan li small{display:block;margin-top:3px;line-height:1.4}
        .cinema-bottom{
          display:flex;align-items:center;justify-content:space-between;border-top:1px solid #ccd3bf;
          color:#52634f;font-size:.62rem;padding-block:16px;
        }
        .cinema-bottom b{font-size:1rem;margin-left:8px}
        @media(prefers-reduced-motion:no-preference){
          .hero-entry > :global(a.hero-entry-primary){transition:background-color .18s ease}
          .hero-entry > :global(a) > span:last-child{transition:transform .18s ease}
          .hero-entry > :global(a:hover) > span:last-child{transform:translate(2px,-2px)}
        }
        @media(prefers-reduced-motion:reduce){
          .home-modern .nav :global(a),.home-modern .nav button{transition:none!important;transform:none!important}
        }
        @media(max-width:1000px){
          .hero-entry > :global(a.hero-entry-card){gap:10px}
          .hero-entry > :global(a.hero-entry-primary){padding-inline:15px}
          .hero-entry-budget{gap:0 12px}
          .hero-entry-budget > :global(a){font-size:.8rem}
        }
        @media(max-width:800px){
          .editorial-grid{grid-template-columns:1fr;max-width:580px;padding-block:32px 24px;row-gap:16px}
          .editorial-copy{padding-top:0}
          .editorial-copy h1{font-size:clamp(2.4rem,12.7vw,4.5rem);margin:18px 0}
          .editorial-copy p{font-size:1rem}
          .hero-entry{margin-top:22px}
          .hero-entry-budget{margin-top:6px}
          .editorial-plan .plan-cover{display:grid;grid-template-columns:39% minmax(0,1fr);align-items:center;gap:4%;border-top:1px solid #c3ccb7;padding-top:15px}
          .plan-drawing{margin:0}
          .plan-caption{border:none;margin:0}
          .editorial-plan ol{margin:12px 0 0;border-top:1px solid #b5c1ad}
          .editorial-plan summary strong{font-size:1rem}
          .cinema-bottom{display:none}
        }
        @media(max-width:520px){
          .hero-entry{display:grid;grid-template-columns:1fr}
          .hero-entry > :global(a.hero-entry-card){padding:12px 17px}
          .hero-entry > :global(a.hero-entry-secondary){padding:6px 0;min-height:44px;justify-content:flex-start;gap:12px}
          .hero-entry > :global(a.hero-entry-secondary) > span:first-child{display:flex;align-items:center;gap:10px}
          .hero-entry > :global(a.hero-entry-secondary) small{margin:0}
          .hero-entry strong{font-size:1rem}
          .hero-entry-budget{justify-content:space-between;gap:0 8px;margin-top:0}
          .hero-entry-budget > :global(a){font-size:clamp(.75rem,3.35vw,.85rem);gap:3px}
        }

      `}</style>
    </main>
  );
}
