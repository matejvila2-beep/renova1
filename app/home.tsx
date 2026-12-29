"use client";

import Link from "next/link";
import Image from "next/image";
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
          <div id="renova-main-navigation" className={mobileMenuOpen ? "navlinks menu-open" : "navlinks"} aria-label="Glavna navigacija">
            <div className="mobile-menu-heading">
              <span className="mobile-menu-eyebrow">DOBRO DOŠAO U RENOVU</span>
              <strong>Što želiš danas?</strong>
            </div>
            {renovationTools.filter(tool=>tool.id!=="exterior").map((tool,index)=><Link key={tool.id} className={index===0?"mobile-nav-item nav-calculator":"mobile-nav-item"} href={tool.href} onClick={() => setMobileMenuOpen(false)}><span className="mobile-nav-item-copy"><small aria-hidden="true">{tool.mark}</small><strong>{tool.menu}</strong></span></Link>)}
            <Link className="mobile-nav-item" href="/izvodaci" onClick={() => setMobileMenuOpen(false)}><span className="mobile-nav-item-copy"><small aria-hidden="true"><HomeArrow /></small><strong>Izvođači</strong></span></Link>
            <a className="mobile-nav-item" href="#za-izvodace" onClick={() => {revealHomeSection("za-izvodace");setMobileMenuOpen(false);}}><span className="mobile-nav-item-copy"><small aria-hidden="true"><HomeArrow direction="right" /></small><strong>Za izvođače</strong></span></a>
            <a className="mobile-nav-item" href="#kako" onClick={() => {revealHomeSection("kako");setMobileMenuOpen(false);}}><span className="mobile-nav-item-copy"><small aria-hidden="true">?</small><strong>Kako funkcionira</strong></span></a>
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
                <p>Provjeri raspon cijena po gradu i složi što ulazi u radove. Korisno i ako već imaš svog majstora.</p>
                <Link className="hero-entry-card hero-entry-primary" href="/kalkulator">
                  <span><small>BEZ PRIJAVE</small><strong>Otvori kalkulator</strong></span>
                  <span aria-hidden="true"><HomeArrow size={20} /></span>
                </Link>
              </div>
            </div>
          </div>
          <div className="wrap editorial-grid">
            <div className="hero-entry-budget" aria-label="Odaberi kako želiš krenuti">
              <Link href="/novi-projekt" aria-label="Za klijente: Započni renovaciju">Započni renovaciju <HomeArrow /></Link>
              <Link href="/pilot/osijek-kupaonica/usporedba">Usporedi dvije ponude <HomeArrow /></Link>
              <Link href="/radim-sam">Radim sam <HomeArrow /></Link>
              <a href="#za-izvodace" onClick={()=>revealHomeSection("za-izvodace")}>Za izvođače <HomeArrow direction="down" /></a>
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
                  <li><b>01</b><span><strong>Opseg radova</strong><small>Zamjena pločica i hidroizolacija tuša</small></span></li>
                  <li><b>02</b><span><strong>Procjena budžeta</strong><small>Površina poda i zidova, raspon i izvor cijene po m²</small></span></li>
                  <li><b>03</b><span><strong>Ponuda izvođača</strong><small>Provjeri uključuje li cijena materijal, odvoz šute i PDV.</small></span></li>
                </ol>
              </details>
            </aside>
          </div>
        </div>
        <div className="wrap cinema-bottom"><span>OD PRVE MJERE DO ZAVRŠETKA</span><span>POMAKNI PREMA DOLJE <b aria-hidden="true"><HomeArrow direction="down" /></b></span></div>
      </section>

      <div className="wrap">
        <HomeNextStep/>
          <aside id="primjer-ponude" className="home-bathroom-proof" aria-labelledby="home-bathroom-title">
            <div className="offer-editorial-art" aria-hidden="true" onPointerMove={moveOfferArt} onPointerLeave={resetOfferArt} onPointerCancel={resetOfferArt}>
              <span>Troškovnik.</span>
              <svg viewBox="0 0 360 224" fill="none" focusable="false" xmlns="http://www.w3.org/2000/svg">
                <path d="M75 186c29-6 146-8 201 1 11 2 14 6 0 9-45 8-156 10-200 3-24-4-23-9-1-13Z" fill="#192d22" opacity=".16"/>
                <g transform="translate(95 26) rotate(-12 68 84)">
                  <rect x="3" y="5" width="137" height="166" fill="#213a2b" opacity=".18"/>
                  <rect width="137" height="166" rx="2" fill="#2a4736"/>
                  <path d="M16 17h105M16 148h105M16 27h66M16 111h105M16 123h105M16 135h74" stroke="#92aa89" stroke-width="1"/>
                  <path d="M28 52h71v41H28zM50 52v41M50 75h49M74 75v18M36 58h9v16h-9zM78 80h14v8H78z" stroke="#edf0d8" stroke-width="1.1"/>
                  <path d="M23 51h-5v42h5M28 99v5h71v-5M60 102h10" stroke="#adc2a1"/>
                </g>
                <g transform="translate(156 29) rotate(10 68 84)">
                  <rect x="3" y="5" width="137" height="166" fill="#1e3024" opacity=".18"/>
                  <rect width="137" height="166" rx="2" fill="#fbf8eb" stroke="#879282"/>
                  <path d="M16 18h105M16 147h105M16 72h105M16 91h105M16 110h105M16 129h105" stroke="#afb8a6"/>
                  <path d="M16 35h46m-46 9h66" stroke="#2b4838" stroke-width="2.4"/>
                  <path d="M16 62h40m-40 19h53m-53 19h45m-45 19h50m19 18h26" stroke="#586b54" stroke-width="1.4"/>
                  <path d="M98 61l4 4 8-9m-12 25 4 4 8-9m-12 44 4 4 8-9" stroke="#2a5940" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="104" cy="99" r="7" stroke="#9e5539" stroke-width="1.4"/>
                  <path d="M104 95v4m0 3v.4" stroke="#9e5539" stroke-width="1.4" stroke-linecap="round"/>
                </g>
              </svg>
            </div>
            <div>
              <span className="eyebrow">IZMIŠLJENI PRIMJER · KUPAONICA</span>
              <h3 id="home-bathroom-title">Tko montira sanitarije?</h3>
              <p>U ponudi A montaža ima cijenu. U ponudi B nije jasno ulazi li u zbroj. Prije usporedbe pitaj izvođača uključuje li ponuda montažu i koliko ukupno plaćaš s PDV-om.</p>
            </div>
            <div className="home-bathroom-actions">
              <Link className="btn" href="/pilot/osijek-kupaonica/usporedba">Isprobaj usporedbu ponuda <HomeArrow /></Link>
              <Link className="text-link" href="/pilot/osijek-kupaonica">Pripremi opis radova <HomeArrow /></Link>
            </div>
          </aside>
        <section id="alati" className="home-story home-tools" tabIndex={-1} aria-labelledby="home-tools-title">
          <div className="home-tools-heading"><div><span className="eyebrow">ALATI ZA RENOVACIJU</span><h2 id="home-tools-title">Odaberi što ti treba.</h2></div><a href="#kako" onClick={()=>revealHomeSection("kako")}>Vidi korake renovacije <span aria-hidden="true"><HomeArrow direction="down" /></span></a></div>
          <ul className="home-tools-grid">
            {renovationTools.map((tool,index)=><li key={tool.id} data-tool={tool.id}><Link className="tool-link" href={tool.href}><span className="tool-mark" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><span className="tool-detail"><strong>{tool.label}</strong><span>{tool.note}</span><small>{tool.badge}</small></span><span className="tool-arrow" aria-hidden="true"><HomeArrow /></span></Link></li>)}
          </ul>
        </section>
        <section className="home-extras" aria-labelledby="home-extras-title">
          <h2 id="home-extras-title">Više o Renovi</h2>
          <details id="kako" name="renova-home-sections" className="home-disclosure home-story">
            <summary><span><strong>Renovacija korak po korak</strong><small>Projekt, upit, ponude i praćenje radova</small></span><span className="home-disclosure-icon" aria-hidden="true"></span></summary>
            <div className="journey-section home-disclosure-body">
          <p className="journey-intro">Kreni od prvog koraka ili se vrati tamo gdje si stao. Projekt možeš pripremiti prije nego što išta pošalješ.</p>
          <ol className="journey-grid chronological-grid">
            <li className="journey-card"><span className="journey-no">KORAK 01</span><h3>Pripremi projekt</h3><p>Odaberi prostor, upiši što želiš promijeniti i postavi okvirni budžet.</p><Link className="journey-arrow" href="/novi-projekt">Započni svoj projekt <HomeArrow /></Link></li>
            <li className="journey-card"><span className="journey-no">KORAK 02</span><h3>Pošalji upit</h3><p>Pregledaj izvođače po području rada i pošalji pripremljeni opis kad budeš spreman.</p><Link className="journey-arrow" href="/izvodaci">Pronađi izvođača <HomeArrow /></Link></li>
            <li className="journey-card"><span className="journey-no">KORAK 03</span><h3>Usporedi i odluči</h3><p>Usporedi ponude po opsegu, cijeni i rokovima. Provjeri što nije uključeno prije odabira.</p><Link className="journey-arrow" href={signedIn?"/dashboard":"/prijava?role=client&next=%2Fdashboard"}>Otvori ponude u projektu <HomeArrow /></Link></li>
            <li className="journey-card"><span className="journey-no">KORAK 04</span><h3>Prati radove</h3><p>Vrati se u projekt za dogovorene faze, poruke i pregled onoga što je završeno.</p><Link className="journey-arrow" href={signedIn?"/dashboard":"/prijava?role=client&next=%2Fdashboard"}>Otvori svoj projekt <HomeArrow /></Link></li>
          </ol>
          <div className="journey-side" aria-label="Pomoć pri pripremi projekta"><strong>Još si u prvom koraku?</strong><a href="#inspiracija" onClick={()=>revealHomeSection("inspiracija")}>Pronađi inspiraciju <HomeArrow direction="down" /></a><Link href="/kalkulator">Procijeni troškove <HomeArrow /></Link></div>

            </div>
          </details>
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
              <span className="eyebrow">RENOVA PRO · USKORO</span>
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

        <section className="home-cta" aria-labelledby="home-basic-title">
          <div><span className="eyebrow">BEZ OBVEZE</span><h2 id="home-basic-title">Kreni bez pretplate.</h2><p>Pokretanje projekta, profil izvođača, upiti i osnovne ponude ne traže plaćeni paket.</p></div>
          <Link className="btn lime" href={signedIn ? "/dashboard" : "/novi-projekt"}>{signedIn ? "Otvori moj pregled" : "Započni renovaciju"} <HomeArrow /></Link>
        </section>
        <footer className="home-footer"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><span>Bolji prostor počinje dobrom idejom.</span><div className="home-footer-links"><Link href="/o-nama">O nama <HomeArrow /></Link><SocialLinks arrow={<HomeArrow size={14} />} /></div></footer>
      </div>

      <style jsx>{`
        .home-modern{overflow:hidden}.mobile-menu-toggle{display:none}
        .space-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #dfe6dc;border-bottom:1px solid #dfe6dc}.space-tab{border-radius:0;background:transparent;color:#607067;box-shadow:none;border-right:1px solid #dfe6dc;justify-content:flex-start;gap:11px;padding:17px 15px;font-size:13px}.space-tab:last-child{border:0}.space-tab span{font-size:10px;color:#9aa69c}.space-tab.active{background:#eaf0e4;color:#244b37}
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
        .chronological-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;margin-top:24px}
        .journey-card{display:flex;flex-direction:column;align-items:start;min-width:0;padding:20px 0 0;border-top:1px solid var(--rule)}
        .journey-card h3{margin:12px 0 6px;font:800 1.23rem/1.25 Manrope,Arial,sans-serif;letter-spacing:-.03em}
        .journey-card p{margin:0 0 8px;line-height:1.5;color:#405847;flex:1}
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
        .home-bathroom-proof{padding:32px 0 48px;border-bottom:1px solid var(--rule)}
        .offer-editorial-art{
          grid-column:1/-1;position:relative;display:grid;place-items:center;isolation:isolate;
          min-width:0;min-height:clamp(208px,37vw,488px);overflow:hidden;container-type:inline-size;
          background:#e9ecdb;border-block:1px solid #d6ddc9;
        }
        .offer-editorial-art>span{
          grid-area:1/1;white-space:nowrap;line-height:.88;letter-spacing:-.09em;
          font:italic 400 clamp(44px,22cqw,270px)/.88 Georgia,serif;
          letter-spacing:-.09em;color:#527158;user-select:none;transform:translateY(-8px);
        }
        .offer-editorial-art>svg{
          grid-area:1/1;z-index:1;width:clamp(232px,42%,528px);max-width:84%;height:auto;
          transform:translateY(16px);
          pointer-events:none;
        }
        @media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference){
          .offer-editorial-art>svg{
            transform:perspective(900px) translateY(16px) rotateX(var(--offer-rotate-x,0deg)) rotateY(var(--offer-rotate-y,0deg));
            transition:transform .20s cubic-bezier(.2,.8,.25,1);
          }
          .offer-editorial-art:hover>svg{transition-duration:.10s}
        }
        .home-bathroom-proof h3{margin:12px 0;font:italic 400 clamp(1.9rem,3vw,2.6rem)/1.1 "Times New Roman",Georgia,serif;letter-spacing:-.04em}
        .home-bathroom-actions{display:grid;justify-items:start;gap:6px}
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
        .home-modern :global(a.nav-calculator){border:1px solid #b5c699;background:#edf5dd;border-radius:9px;padding:7px 10px;color:#173f30;font-weight:800}
        .home-modern .nav > :global(a.logo){
          display:inline-flex;align-items:center;flex:none;white-space:nowrap;min-height:44px;
        }
        @media(min-width:761px){
          .home-modern .nav{height:auto;padding-block:16px}
          .home-modern .navlinks{gap:8px clamp(8px,1.35vw,22px)}
          .home-modern .navlinks > :global(a){display:inline-flex;align-items:center;min-height:44px}
        }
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
          .home-modern .navlinks{flex:1;min-width:0;flex-wrap:nowrap;align-items:center;gap:clamp(8px,1vw,16px)}
          .home-modern .navlinks > :global(a){white-space:nowrap;font-size:14px}
          .home-modern .navlinks > :global(a.mobile-menu-account){padding-inline:13px;margin-left:4px}
        }
        .cinema-hero{
          --ink:#173f30;--leaf:#405d3a;--line:#bbc5b0;--linen:#f6f5ea;
          color:var(--ink);background:var(--linen);border-bottom:1px solid var(--line);
        }
        .hero-scene{position:relative;isolation:isolate;background:var(--linen)}
        .hero-scene :global(.hero-photo){object-fit:cover;object-position:50% 52%;z-index:-2}
        .hero-scene::before{
          content:"";position:absolute;inset:0;z-index:-1;
          background:linear-gradient(90deg,rgba(248,246,233,.94),rgba(248,246,233,.8) 45%,transparent 58%);
        }
        .hero-scene .wrap{
          display:grid;align-items:center;
          min-height:clamp(544px,46vw,736px);padding-block:64px;
        }
        .editorial-copy{max-width:48%}
        .cinema-kicker,.cinema-bottom,.editorial-copy small,.editorial-plan summary small{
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
          color:#294739;max-width:40ch;margin:0;font-size:1.125rem;line-height:1.55;text-wrap:pretty;
        }
        .editorial-copy :global(a.hero-entry-primary){
          display:inline-flex;align-items:center;justify-content:space-between;gap:48px;
          min-height:64px;margin-top:32px;background:var(--ink);color:white;
          padding:8px 24px;border-radius:6px;
        }
        .editorial-copy small,.editorial-copy strong{display:block}
        .editorial-copy small{font-size:.625rem;letter-spacing:.12em}
        .editorial-copy strong{font:800 1.0625rem/24px Manrope,Arial,sans-serif;letter-spacing:-.02em}
        .editorial-copy :global(a) > span:last-child{display:inline-flex}
        .editorial-copy small,.editorial-copy :global(a) > span:last-child{color:#dceba9}
        .editorial-copy :global(a.hero-entry-primary:hover){background:#28563f}
        .editorial-grid{
          display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);align-items:start;
          gap:64px;padding-block:32px;
        }
        .hero-entry-budget{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:32px}
        .hero-entry-budget > :global(a){
          display:flex;align-items:center;justify-content:space-between;gap:8px;
          min-height:56px;padding:8px 0;border-bottom:1px solid var(--line);
          color:#224635;font:700 1rem/1.35 Manrope,Arial,sans-serif;letter-spacing:-.025em;
        }
        .hero-entry-budget :global(svg){color:var(--leaf)}
        .hero-entry-budget > :global(a:hover),.editorial-plan summary:hover strong{text-decoration:underline;text-underline-offset:4px}
        .cinema-hero :global(a:focus-visible),.editorial-plan summary:focus-visible,
        .home-modern .nav :global(:focus-visible){outline:3px solid #245e43;outline-offset:4px}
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
        .cinema-bottom{
          display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--line);
          color:var(--leaf);font-size:.625rem;padding-block:16px;
        }
        .cinema-bottom b{font-size:1rem;margin-left:8px}
        @media(max-width:1000px){
          .editorial-grid{gap:32px}
          .hero-entry-budget{column-gap:16px}
          .hero-entry-budget > :global(a){font-size:.9rem}
          .plan-drawing{width:96px}
          .plan-cover,.plan-caption{gap:16px}
          .editorial-copy p{font-size:1rem}
        }
        @media(max-width:800px){
          .hero-scene{background:#123124;color:#fffef5}
          .hero-scene :global(.hero-photo){object-position:82% 50%}
          .hero-scene::before{
            background:linear-gradient(90deg,rgba(8,31,23,.88) 0%,rgba(8,31,23,.72) 60%,rgba(8,31,23,.12));
          }
          .hero-scene .wrap{min-height:512px;padding-block:48px}
          .editorial-copy{max-width:66%}
          .editorial-copy h1{font-size:clamp(2.5rem,8vw,3.75rem)}
          .editorial-copy h1 em,.cinema-kicker{color:#f3eed0}
          .editorial-copy p{color:white;line-height:1.5}
          .editorial-copy :global(a.hero-entry-primary){background:var(--linen);color:var(--ink)}
          .editorial-copy :global(a.hero-entry-primary:hover){background:#e6efcf}
          .editorial-copy small,.editorial-copy :global(a) > span:last-child{color:var(--leaf)}
          .editorial-copy :global(a.hero-entry-primary:focus-visible){outline-color:white}
          .editorial-grid{grid-template-columns:1fr;gap:16px;padding-block:16px 24px}
          .hero-entry-budget > :global(a){min-height:48px;font-size:1rem}
          .plan-drawing{width:112px}
          .cinema-bottom{display:none}
        }
        @media(max-width:560px){
          .hero-scene .wrap{align-items:start;min-height:0;padding-block:40px 144px}
          .hero-scene :global(.hero-photo){object-position:87% center}
          .hero-scene::before{
            background:linear-gradient(180deg,rgba(8,29,20,.84),rgba(8,29,20,.71) 60%,rgba(8,29,20,.08) 92%);
          }
          .editorial-copy{max-width:none}
          .editorial-copy h1{font-size:clamp(2.375rem,12.3vw,3.75rem);margin:16px 0 24px}
          .editorial-copy :global(a.hero-entry-primary){margin-top:24px;min-height:64px;padding-inline:16px;gap:32px}
          .editorial-copy strong{font-size:1rem}
          .hero-entry-budget{grid-template-columns:1fr}
          .plan-cover{min-height:96px}
          .plan-drawing{width:28%}
          .plan-caption{gap:8px}
          .editorial-plan summary small{font-size:.625rem;letter-spacing:.08em}
        }
        @media(prefers-reduced-motion:no-preference){
          .editorial-copy :global(a.hero-entry-primary){transition:background-color .16s}
          .editorial-copy :global(a) > span:last-child,.hero-entry-budget :global(svg){transition:transform .16s ease-out}
          .editorial-copy :global(a:hover) > span:last-child,.hero-entry-budget :global(a:hover svg){transform:translate(2px,-2px)}
          .hero-entry-budget :global(a[href^="#"]:hover svg){transform:translateY(2px)}
        }
        @media(prefers-reduced-motion:reduce){
          .home-modern .nav :global(a),.home-modern .nav button,.cinema-hero :global(a){transition:none!important;transform:none!important}
        }
      `}</style>
    </main>
  );
}
