"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const contractorQuestions = ["Jesu li u cijeni hidroizolacija i odvoz šute?", "Što nabavljam ja, a što je uključeno u ponudu?", "Koji je konačan iznos za plaćanje i je li PDV uključen?"] as const;

type Audience = "client" | "contractor";

const freeFeatures = {
 contractor: ["Javni profil s uslugama i područjem rada", "Pregled upita i ručno sastavljanje ponuda", "Poruke i praćenje dogovorenih poslova"],
 client: ["Kalkulator okvirnog budžeta i trajanja", "Inspiracija, filtri i favoriti na ovom uređaju", "Priprema projekta, upiti, ponude i praćenje radova"],
};

const comparison = {
 contractor: [
  ["Poslane ponude mjesečno", "Plan: do 3 poslane ponude besplatno.", "Plan: više od 3 poslane ponude mjesečno."],
  ["Priprema ponude", "Ručna izrada ponude.", "Spremljeni predlošci su dodatak za poslove koji se ponavljaju."],
  ["Profil i upiti", "Javni profil i pregled upita.", "Isto. Pro ne kupuje bolji položaj u imeniku ni zajamčene upite."],
 ],
 client: [
  ["Troškovi", "Okvirni raspon cijene i trajanja radova.", "Za kupaonicu: budžet po fazama, nepoznati troškovi označeni i plan za izvoz."],
  ["Plan za prostor", "Ideje, filtri i favoriti.", "Za podržane prostorije: koraci, popis materijala i mjere koje treba provjeriti."],
  ["Projekt i ponude", "Možeš pripremiti projekt, poslati upit i pregledati ponude.", "Isto. Za osnovni projekt i upite nije potrebna kupnja."],
 ],
} as const;

export default function PlanCatalog({initialAudience}:{initialAudience:Audience}) {
 const [audience, setAudience] = useState<Audience>(initialAudience);
 const [copyStatus, setCopyStatus] = useState("");
 const [materials, setMaterials] = useState(false);

 useEffect(() => {
  const sync = () => setAudience(new URLSearchParams(location.search).get("audience") === "client" ? "client" : "contractor");
  sync();
  window.addEventListener("popstate", sync);
  return () => window.removeEventListener("popstate", sync);
 }, []);

 async function copyQuestions(){
  try {await navigator.clipboard.writeText(contractorQuestions.map(question => "• " + question).join("\n"));setCopyStatus("Pitanja su kopirana.");}
  catch {setCopyStatus("Kopiranje nije dostupno. Označi pitanja iznad i kopiraj ih ručno.");}
 }

 function changeAudience(value: Audience) {
  setAudience(value);
  history.replaceState(history.state, "", value === "client" ? "/pretplata?audience=client" : "/pretplata");
 }

 const contractor = audience === "contractor";
 return (
  <main className="page catalog"><div className="wrap">
   <nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" width="25" height="25" alt="" />RENOVA<span>.</span></Link><Link href="/dashboard">Moj račun</Link></nav>
   <header className="pricing-hero">
    <div>
     <p className="kicker">RENOVA / PAKETI</p>
     <h1 id="glavni-sadrzaj" tabIndex={-1}>Što dobivaš s <em>RENOVA-om?</em></h1>
    </div>
    <p>Besplatni alati dostupni su već danas. Pro za izvođače i Premium za klijente stižu uskoro. Kupnja još nije dostupna.</p>
   </header>
   <div className="audience" role="group" aria-label="Prikaži pakete za">
    <button type="button" aria-controls="plan-options" aria-pressed={contractor} onClick={() => changeAudience("contractor")}>Izvodim radove<small aria-hidden="true">Besplatno / Pro</small></button>
    <button type="button" aria-controls="plan-options" aria-pressed={!contractor} onClick={() => changeAudience("client")}>Renoviram dom<small aria-hidden="true">Besplatno / Premium</small></button>
   </div>
   <section id="plan-options" className="price-grid" aria-label={contractor ? "Paketi za izvođače" : "RENOVA za klijente"}>
    <article className="tier">
     <p className="kicker">DOSTUPNO SADA</p>
     <h2>Besplatno <span className="price">0 €</span></h2>
     <p>{contractor ? "Izradi profil, odgovori na upite i ručno sastavi ponudu. Bez kartice." : "Isplaniraj zahvat i prati dogovore na jednom mjestu."}</p>
     <ul>{freeFeatures[audience].map(feature => <li key={feature}>{feature}</li>)}</ul>
     {contractor?<Link className="btn light" href="/prijava?role=contractor">Izradi besplatan profil</Link>:
      <div className="client-plan-links"><Link className="btn light" href="/novi-projekt">Započni svoj projekt</Link><Link className="btn light" href="/kalkulator">Otvori besplatni kalkulator</Link></div>}
    </article>
    {contractor && <article className="tier pro">
     <p className="kicker">PRO ZA IZVOĐAČE · USKORO DOSTUPNO</p>
     <h2><span>Pro:</span> za izvođače koji šalju više ponuda</h2>
     <p>Plan je da do 3 ponude mjesečno možeš poslati besplatno. Ako redovito šalješ više, Pro će nuditi veći mjesečni limit.</p>
     <ul><li>Više poslanih ponuda mjesečno nego u besplatnom paketu</li><li>Spremljeni predlošci kao dodatak, da ne prepisuješ iste stavke</li><li>Ti provjeravaš i šalješ ponudu. Ništa se ne šalje samo.</li></ul>
     <p className="launch-note"><strong>Ograničenje još ne vrijedi.</strong> Kupnja još nije dostupna. Broj ponuda i cijena bit će navedeni prije otvaranja kupnje.</p>
     <a className="btn lime" href="#primjer-predloska">Pogledaj primjer predloška</a>
    </article>}
    {!contractor && <article className="tier pro premium" aria-labelledby="plan-client-premium-title">
     <p className="kicker">PREMIUM ZA KLIJENTE · USKORO DOSTUPNO</p>
     <h2 id="plan-client-premium-title"><span>Premium:</span> detaljniji plan radova i budžeta</h2>
     <p>Za klijente koji žele razraditi detalje prije kupnje materijala ili prihvaćanja ponude.</p>
     <ul><li>Razrada troškova po fazama kupaonice, s označenim nepoznatim stavkama i izvozom</li><li>Osobni plan inspiracije za podržane prostorije: koraci, materijal i provjere mjera</li><li>Osnovni kalkulator, upiti i pregled ideja ostaju besplatni</li></ul>
     <p className="launch-note"><strong>Kupnja još nije dostupna.</strong> Pogledaj ogledni primjer usporedbe prije odluke.</p>
     <div className="client-plan-links"><a className="btn lime" href="#primjer-usporedbe">Primjer usporedbe ponuda</a><Link className="btn light" href="/kalkulator#calc-premium-title">Primjer plana troškova</Link><Link className="btn light" href="/inspiracija#studio-title">Primjer plana prostora</Link></div>
    </article>}
   </section>
   {!contractor && <section id="primjer-usporedbe" className="demo offer-demo" aria-labelledby="example-compare-title">
    <div>
     <p className="kicker">IZMIŠLJEN PRIMJER · PREMIUM USKORO</p>
     <h2 id="example-compare-title">Koja je ponuda za kupaonicu stvarno jeftinija?</h2>
     <p className="muted">Obje ponude i svi iznosi su izmišljeni. Nisu ponude izvođača ni procjena tržišne cijene. Primjer pokazuje što vrijedi provjeriti; ne obrađuje tvoje ponude.</p>
    </div>
    <div className="sample">
     <h3>Ponuda A · 3.600 € bez PDV-a</h3>
     <ul><li>Hidroizolacija: +260 € bez PDV-a</li><li>Odvoz šute: +140 € bez PDV-a</li><li>PDV u ovom primjeru (25 % na 4.000 €): +1.000 €</li></ul>
     <p><strong>Isti opseg: 5.000 € s PDV-om</strong></p>
    </div>
    <div className="sample">
     <h3>Ponuda B · 4.800 € s PDV-om</h3>
     <ul><li>Hidroizolacija i odvoz šute već uključeni</li><li>Nema dodataka za isti opseg</li></ul>
     <p><strong>Isti opseg: 4.800 € s PDV-om</strong></p>
    </div>
    <p className="offer-takeaway"><strong>Za isti opseg B je 200 € jeftinija.</strong> Prije odluke traži da obje ponude jasno navedu što nedostaje i konačan iznos za plaćanje.</p>
    <div className="offer-questions">
     <h3>Što pitati izvođača</h3>
     <ul>{contractorQuestions.map(question => <li key={question}>{question}</li>)}</ul>
     <button type="button" className="light" onClick={copyQuestions}>Kopiraj pitanja</button>
     <p role="status">{copyStatus}</p>
    </div>
   </section>}
   <section className="comparison" aria-labelledby="plan-comparison">
    <h2 id="plan-comparison">Što će dodati plaćeni paketi?</h2>
    <p>{contractor ? "Plan za buduće pakete. Slanje ponuda trenutačno se ne mijenja." : "Premium je zamišljen za trenutak kad trebaš detalje prije kupnje materijala ili dogovora o radovima."}</p>
    {comparison[audience].map(([label, free, paid]) => (
     <article className="comparison-row" key={label}>
      <h3>{label}</h3>
      <dl>
       <div><dt>{contractor ? "Besplatno · plan" : "Besplatno · sada"}</dt><dd>{free}</dd></div>
       <div><dt>{contractor ? "Pro" : "Premium"} · uskoro</dt><dd>{paid}</dd></div>
      </dl>
     </article>
    ))}
   </section>
   {contractor && <section id="primjer-predloska" className="demo" aria-labelledby="example-title">
    <div><p className="kicker">INTERAKTIVNI PRIMJER · NE SPREMA SE</p><h2 id="example-title">Jedan predložak, dvije varijante ponude</h2><p className="muted">Na primjeru vidi što se mijenja kad klijent nabavlja pločice ili kad ih nudiš ti. Ovo nije stvarna ponuda ni procjena cijene.</p></div>
    <div className="sample">
     <label className="option"><input type="checkbox" checked={materials} onChange={event => setMaterials(event.target.checked)} /> Uključi i nabavu pločica</label>
     <div aria-live="polite">
      <h3>Keramika u kupaonici · primjer</h3>
      <ul><li>Priprema podloge i postavljanje pločica</li><li>Fugiranje i završno čišćenje</li><li>{materials ? "Nabava pločica prema dogovorenom modelu" : "Pločice nabavlja klijent"}</li></ul>
     </div>
    </div>
   </section>}
   <section className="faq" aria-labelledby="plan-faq">
    <h2 id="plan-faq">Česta pitanja</h2>
    <details><summary>Treba li mi pretplata za upit ili običnu ponudu?</summary><p>Ne. Klijenti mogu poslati upit, a izvođači sastaviti i poslati ponudu ručno bez pretplate.</p></details>
    {contractor && <>
     <details><summary>Vrijedi li granica od 3 ponude već sada?</summary><p>Ne. To je plan za besplatni paket nakon lansiranja Pro paketa. Trenutačno nismo uključili novu mjesečnu granicu.</p></details>
     <details><summary>Dobivam li više upita ako uzmem Pro?</summary><p>Ne. Planirani Pro omogućuje slanje više ponuda, ali ne jamči više upita, bolji položaj u imeniku ni dodijeljeni posao.</p></details>
     <details><summary>Kada mogu kupiti Pro?</summary><p>Paket još nije u prodaji. Cijena, obnova i način otkazivanja bit će vidljivi prije plaćanja.</p></details>
    </>}
    {!contractor&&<details><summary>Moram li kupiti Premium za pokretanje projekta?</summary><p>Ne. Osnovno planiranje, slanje upita i pregled ponuda možeš koristiti bez plaćanja. Premium još nije u prodaji.</p></details>}
    <details><summary>Jesu li radovi uključeni u cijenu RENOVA-e?</summary><p>Ne. Opseg, cijenu i uvjete radova dogovaraš izravno s drugom stranom.</p></details>
   </section>
  </div>
   <style jsx>{`
    .catalog{
      --forest:#173f30;--olive:#52683d;--line:#bcc7b4;--cream:#f6f5ea;
      color:var(--forest);background:#fafaf5;padding:0 0 clamp(40px,7vw,96px);
      line-height:1.5;overflow-wrap:break-word;
    }
    .catalog .nav{border-color:var(--line);margin:0;align-items:center}
    .catalog .nav :global(a){display:inline-flex;align-items:center;min-height:44px;font-weight:700}
    .catalog .nav img{margin-right:7px}
    .catalog .nav :global(a:last-child){font-size:.9rem;text-decoration:underline;text-underline-offset:5px}
    .pricing-hero{
      display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);
      gap:6%;align-items:end;padding-block:clamp(34px,5vw,72px);
    }
    .kicker{margin:0;letter-spacing:.12em;font-size:.7rem;font-weight:700;line-height:1.5;color:var(--olive)}
    .pricing-hero .kicker{display:flex;align-items:center;gap:12px}
    .pricing-hero .kicker:before{
      content:"";width:36px;height:11px;
      background:linear-gradient(currentColor,currentColor) center/100% 1px no-repeat,
        linear-gradient(120deg,transparent 16%,currentColor 17% 21%,transparent 22% 78%,currentColor 79% 83%,transparent 84%);
    }
    .pricing-hero h1{
      margin:18px 0 0;color:inherit;font:800 clamp(2.8rem,5.7vw,4.8rem)/1.02 Manrope,Arial,sans-serif;
      letter-spacing:-.064em;
    }
    .pricing-hero h1 em{display:block;font:italic 400 .96em/1.06 "Times New Roman",Georgia,serif;letter-spacing:-.045em;color:var(--olive)}
    .pricing-hero>p{margin:0 0 .32em;max-width:39ch;font-size:clamp(1.05rem,1.6vw,1.32rem);color:#385343;text-wrap:pretty}
    .audience,.price-grid,.demo,.comparison-row dl{
      display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
    }
    .audience{border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
    .catalog .audience button{
      position:relative;display:flex;justify-content:space-between;align-items:center;
      gap:6px;flex-wrap:wrap;min-height:64px;color:var(--forest);background:none;
      border-radius:0;padding:14px clamp(16px,3vw,38px);font:800 clamp(1rem,1.7vw,1.26rem)/1.3 Manrope,Arial,sans-serif;
      letter-spacing:-.03em;box-shadow:none;transform:none;text-align:left;
    }
    .audience button small{font:500 .85rem/1.3 "DM Sans",sans-serif;letter-spacing:0}
    .catalog .audience button:hover{background:#e7eddf}
    .catalog .audience button[aria-pressed=true]{background:var(--forest);color:white}
    .audience button[aria-pressed=true] small{color:#dceba9}
    .catalog .audience button:focus-visible{z-index:1}
    .price-grid{border-bottom:1px solid var(--line)}
    .tier{display:flex;flex-direction:column;min-width:0;padding:clamp(22px,3vw,38px);background:#e9efe2}
    .tier.pro{background:var(--cream);border-left:1px solid var(--line)}
    .tier.premium{background:#f5efdf}
    .tier .kicker{display:flex;align-items:center;gap:9px;letter-spacing:.09em;color:#344f38}
    .tier .kicker:before{content:"";width:8px;height:8px;flex:none;border-radius:50%;background:currentColor}
    .pro .kicker:before{background:transparent;border:1.5px solid currentColor}
    .tier h2,.comparison h2,.demo h2,.faq h2{
      font:800 clamp(1.9rem,3.3vw,2.85rem)/1.09 Manrope,Arial,sans-serif;letter-spacing:-.05em;
      margin:14px 0 0;color:inherit;text-wrap:balance;
    }
    .tier h2{display:flex;align-items:baseline;flex-wrap:wrap;gap:5px 14px}
    .price{font:italic 400 .83em/1.1 "Times New Roman",Georgia,serif;color:var(--olive);letter-spacing:-.03em;white-space:nowrap}
    .tier.pro h2{display:block;font-size:clamp(1.08rem,1.65vw,1.36rem);line-height:1.28;letter-spacing:-.03em}
    .tier.pro h2 span{font-size:clamp(1.9rem,3.3vw,2.85rem);line-height:1.09;letter-spacing:-.05em}
    .tier h2+p,.comparison>p,.demo .muted,.faq p{margin:14px 0 0;color:#3f5749;max-width:65ch}
    .tier ul,.sample ul,.offer-questions ul{margin:20px 0 22px;padding:0;list-style:none}
    .tier li,.sample li,.offer-questions li{
      position:relative;line-height:1.45;padding:11px 0 11px 22px;border-top:1px solid #becab6;
    }
    .tier li:before,.sample li:before,.offer-questions li:before{
      position:absolute;content:"";left:1px;top:1.33em;width:10px;height:1px;background:var(--olive);
    }
    .launch-note{font-size:.91rem;margin:0 0 20px;padding-left:14px;border-left:2px solid #899877;color:#3b5140}
    .client-plan-links{display:flex;align-items:start;flex-wrap:wrap;gap:8px 18px;margin-top:auto}
    .catalog .tier :global(.btn),.catalog .offer-questions button{
      min-height:46px;max-width:100%;white-space:normal;text-align:center;line-height:1.35;
      padding:12px 18px;border:0;background:var(--forest);color:white;box-shadow:none;border-radius:5px;
      transform:none;font-weight:700;font-size:.95rem;
    }
    .tier > :global(.btn){align-self:flex-start;margin-top:auto}
    .catalog .tier :global(.btn:hover),.catalog .offer-questions button:hover{background:#2a5943}
    .catalog .tier.pro :global(.btn),.catalog .client-plan-links :global(a.btn:not(:first-child)){
      color:var(--forest);background:none;text-decoration:underline;text-underline-offset:5px;padding-inline:0;
    }
    .catalog .tier.pro :global(.btn:hover),.catalog .client-plan-links :global(a.btn:not(:first-child):hover){text-decoration-thickness:2px}
    .comparison,.demo,.faq{margin-top:clamp(42px,6vw,84px)}
    .comparison h2,.faq h2{margin:0 0 16px}
    .comparison>p{margin:0 0 24px}
    .comparison-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,3fr);border-top:1px solid var(--line)}
    .comparison-row:last-child{border-bottom:1px solid var(--line)}
    .comparison-row h3,.demo h3{margin:0;font:800 1.16rem/1.3 Manrope,Arial,sans-serif;letter-spacing:-.03em}
    .comparison-row h3{padding:22px 12px 15px 0}
    .comparison-row dl{margin:0}
    .comparison-row dl>div{padding:22px}
    .comparison-row dl>div:last-child{background:var(--cream)}
    .comparison-row dt{color:var(--olive);font-size:.78rem;font-weight:700;letter-spacing:.04em}
    .comparison-row dd{margin:6px 0 0;line-height:1.48}
    .demo{
      scroll-margin-top:20px;align-items:start;background:#e9efe2;padding:clamp(22px,3.5vw,44px);
      gap:clamp(20px,3vw,38px);
    }
    .offer-demo>div:first-child,.offer-takeaway,.offer-questions{grid-column:1/-1}
    .sample{background:#fffef9;padding:clamp(18px,2vw,28px);border-top:2px solid var(--forest)}
    .sample ul,.offer-questions ul{margin:14px 0 0}
    .sample p{font-variant-numeric:tabular-nums;margin:8px 0 0}
    .option{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer;font-weight:700;margin:0 0 14px}
    .option input{width:22px;height:22px;margin:0;flex:none;accent-color:var(--forest)}
    .offer-takeaway{margin:0;font-size:1.1rem}
    .offer-questions{user-select:text}
    .offer-questions button{margin-top:12px}
    .offer-questions [role=status]{margin:8px 0 0}
    .offer-questions [role=status]:empty{margin:0}
    .faq details{border-bottom:1px solid var(--line)}
    .faq details:first-of-type{border-top:1px solid var(--line)}
    .faq summary{display:flex;align-items:center;justify-content:space-between;gap:14px;list-style:none;font-weight:700;cursor:pointer;padding:18px 0;min-height:52px}
    .faq summary::-webkit-details-marker{display:none}
    .faq summary:after{content:"+";font:400 1.4rem/1.2 Manrope,sans-serif}
    .faq details[open] summary:after{content:"−"}
    .faq summary:hover{text-decoration:underline;text-underline-offset:4px}
    .faq p{margin:0 0 20px}
    .catalog :global(a:focus-visible),.catalog button:focus-visible,.catalog summary:focus-visible,.catalog input:focus-visible{
      outline:3px solid #185c3e;outline-offset:3px;
    }
    @media(max-width:800px){
      .pricing-hero,.price-grid,.comparison-row,.demo{grid-template-columns:minmax(0,1fr)}
      .pricing-hero{gap:16px;padding-block:26px}
      .pricing-hero h1{font-size:clamp(2.35rem,10vw,3.6rem);margin-top:12px}
      .pricing-hero>p{font-size:1rem;max-width:52ch;margin:0}
      .catalog .audience button{flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:4px;padding:13px}
      .audience button small{font-size:.78rem}
      .tier.pro{border-left:0;border-top:1px solid var(--line)}
      .tier.pro h2 span{font-size:1.6rem}
      .comparison-row h3{padding:17px 0 10px}
      .comparison-row dl>div{padding:14px}
      .comparison-row dl>div:first-child{padding-left:0}
    }
    @media(max-width:530px){
      .catalog .audience button{font-size:.95rem;padding:12px 8px}
      .audience button small{font-size:.72rem}
      .tier,.demo{padding:22px 16px}
      .tier .kicker{font-size:.65rem;letter-spacing:.06em}
      .tier ul{margin:14px 0}
      .tier li,.sample li,.offer-questions li{font-size:.94rem;padding-block:9px}
      .tier li:before,.sample li:before,.offer-questions li:before{top:1.22em}
      .client-plan-links{flex-direction:column;gap:0}
      .comparison-row dl{grid-template-columns:1fr}
      .comparison-row dl>div{padding:10px 0 16px}
      .comparison-row dl>div:last-child{padding:12px 14px;margin-bottom:16px;border-left:2px solid #829474}
      .comparison-row dd{font-size:.94rem}
    }
    @media(prefers-reduced-motion:reduce){
      .catalog :global(a),.catalog button{transition:none!important}
    }
   `}</style>
  </main>
 );
}
