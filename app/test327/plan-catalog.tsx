"use client";

import {createClient} from "@/lib/supabase/client";
import Link from "next/link";
import ProExample from "./pro-example";
import { useEffect, useState } from "react";
import { freeFeatures, plannedFeatures, planCatalog, formatPlanPrice, planRelease, type PlanAudience } from "@/lib/plan-catalog-data";

const contractorQuestions = [
 "Je li u cijenu uključena hidroizolacija poda i zidova tuša?",
 "Uključuje li ponuda utovar i odvoz šute?",
 "Možete li navesti konačnu cijenu s PDV-om za sve te radove, ako pločice nabavljam ja?",
] as const;

type Audience = PlanAudience;

const offerItems = [
 {
  work: "Polaganje i fugiranje",
  a: "Uključeno. Pločice nabavlja klijent.",
  b: "Uključeno. Pločice nabavlja klijent.",
 },
 {
  work: "Hidroizolacija",
  a: "Nije potvrđeno pokriva li cijena pod i zidove tuša.",
  clarified: "Doplata za pod i zidove tuša uključena je u novi zbroj.",
  b: "Pod i zidovi tuša uključeni su u cijenu.",
 },
 {
  work: "Odvoz šute",
  a: "Odvoz nije naveden. Treba provjeriti i utovar.",
  clarified: "Doplata za utovar i odvoz uključena je u novi zbroj.",
  b: "Utovar i odvoz uključeni su u cijenu.",
 },
 {
  work: "PDV",
  a: "Naveden je iznos bez PDV-a.",
  clarified: "Novi zbroj uključuje PDV.",
  b: "PDV je uključen u ukupnu cijenu.",
 },
];

export default function PlanCatalog({initialAudience,sandboxEnabled=false}:{initialAudience:Audience;sandboxEnabled?:boolean}) {
 const [audience, setAudience] = useState<Audience>(initialAudience);
 const [annual,setAnnual]=useState(false);
 const [copyStatus, setCopyStatus] = useState("");
 const [clarified, setClarified] = useState(false);
 const [testBusy,setTestBusy]=useState(false),[testMessage,setTestMessage]=useState("");
 async function openSandbox(kind:"checkout"|"portal"){
  setTestBusy(true);setTestMessage("");
  try{
   const response=await fetch("/api/test327",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"checkout",priceKey:(audience==="client"?"premium":"pro")+"_month"})});
   const data=await response.json();
   if(!response.ok||data.sandbox!==true||typeof data.url!=="string")throw new Error(data.error||"Testna naplata nije dostupna.");
   window.location.assign(data.url);
  }catch(e){setTestMessage(e instanceof Error?e.message:"Testna naplata nije dostupna.");}finally{setTestBusy(false);}
 }

 async function copyQuestions(){
  try {await navigator.clipboard.writeText(contractorQuestions.map(question => "• " + question).join("\n"));setCopyStatus("Pitanja su kopirana.");}
  catch {setCopyStatus("Kopiranje nije dostupno. Označi pitanja iznad i kopiraj ih ručno.");}
 }

 function changeAudience(value: Audience) {
  setAudience(value);
 }

 const contractor = audience === "contractor";
 const plans=planCatalog[audience];
 const paidPrice=<div aria-live="polite" aria-atomic="true">
   <div className="plan-price"><strong>{formatPlanPrice(annual ? plans.paid.annualCents : plans.paid.monthlyCents)}</strong><span>{annual?"za 12 mjeseci":"/ mjesec"}</span></div>
   <p className="annual-price">{annual ? "Umjesto 12 × "+formatPlanPrice(plans.paid.monthlyCents) : "ili "+formatPlanPrice(plans.paid.annualCents)+" za 12 mjeseci"}. Godišnje štediš {formatPlanPrice(12*plans.paid.monthlyCents-plans.paid.annualCents)}.</p>
  </div>;
 const limit=(paid:boolean)=>contractor?`${planCatalog.contractor[paid?"paid":"free"].offersPerMonth} ${paid?"novih ponuda":"nova ponuda"} mjesečno`:`${planCatalog.client[paid?"paid":"free"].activeProjects} ${paid?"aktivna projekta":"aktivan projekt"}`;
 return (
  <main className="page catalog"><div className="wrap">
   <nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" width="25" height="25" alt="" />RENOVA<span>.</span></Link><Link href="/dashboard">Moj račun</Link></nav>
   <header className="pricing-hero">
    <div>
     <p className="kicker">RENOVA / PAKETI</p>
     <h1 id="glavni-sadrzaj" tabIndex={-1}>{contractor ? <>Ponuda bez <em>prepisivanja.</em></> : <>Provjeri ponude <em>prije potpisa.</em></>}</h1>
    </div>
    <p>{contractor ? "Besplatno predstavi svoje usluge, pregledaj upite i pošalji prvu ponudu." : "Besplatno procijeni trošak, pripremi upit i pregledaj ponude."} <span>{contractor?"Pro za izvođače":"Premium za klijente"} · Uskoro dostupno</span>Kupnja još nije dostupna.</p>
   </header>
   <div className="audience" data-audience={audience} role="group" aria-label="Prikaži pakete za">
    <button type="button" aria-controls="plan-options" aria-pressed={contractor} onClick={() => changeAudience("contractor")}>Izvodim radove<small aria-hidden="true">Free / Pro za izvođače</small></button>
    <button type="button" aria-controls="plan-options" aria-pressed={!contractor} onClick={() => changeAudience("client")}>Renoviram dom<small aria-hidden="true">Free / Premium za klijente</small></button>
   </div>
   <div className="billing-period" role="group" aria-label="Razdoblje prikaza cijena">
    <button type="button" aria-controls="plan-options" aria-pressed={!annual} onClick={()=>setAnnual(false)}>Mjesečno</button>
    <button type="button" aria-controls="plan-options" aria-pressed={annual} onClick={()=>setAnnual(true)}>Godišnje</button>
   </div>
   <section id="plan-options" className="price-grid" aria-label={contractor ? "Paketi za izvođače" : "RENOVA za klijente"}>
    <article className="tier">
     <p className="kicker">{contractor ? "PROFIL I PONUDE" : "OKVIRNA PROCJENA I UPITI"}</p>
     <h2>Besplatno danas</h2>
     <div className="plan-price"><strong>{formatPlanPrice(plans.free.monthlyCents)}</strong><span>{annual?"za 12 mjeseci":"/ mjesec"}</span></div>
     <p className="quota"><strong>{limit(false)}</strong> · {planRelease.quotasEnforced?"uključeno":"planirani limit"}</p>
     <p>{contractor ? "Predstavi svoje usluge, odgovori na upit i dogovori posao s klijentom." : "Provjeri okvirnu cijenu i izvore ili pripremi osnovni upit za radove."}</p>
     <ul>{freeFeatures[audience].map(feature => <li key={feature}>{feature}</li>)}</ul>
     {contractor ? <Link className="btn light" href="/prijava?role=contractor">Izradi besplatan profil</Link> :
      <div className="client-plan-links">
       <Link className="btn light" href="/novi-projekt">Započni svoj projekt</Link>
       <Link className="btn light" href="/kalkulator">Otvori besplatni kalkulator</Link>
       <Link className="btn light" href="/radim-sam">Radim sam</Link>
      </div>}
    </article>
    {contractor ? <article className="tier pro">
     <p className="kicker">PRIPREMA I PRAĆENJE PONUDA</p>
     <h2>Pro za izvođače — uskoro dostupno</h2>
     {paidPrice}
     <p className="quota"><strong>{limit(true)}</strong> · uz aktivan paket</p>
     <p>Moći ćeš ponovno koristiti svoje stavke i klijentu pokazati što se promijenilo u ponudi.</p>
     <ul>{plannedFeatures.contractor.map(feature => <li key={feature}>{feature}</li>)}</ul>
     <p className="launch-note"><strong>Kupnja još nije dostupna.</strong> Prikazane cijene su planirane; konačni porezni i naplatni uvjeti bit će potvrđeni prije aktivacije. Za pregled upita, poruke i slanje osnovne ponude nije potreban Pro.</p>
     <a className="btn lime" href="#primjer-predloska">Pogledaj primjer predloška</a>
    </article> : <article className="tier pro premium" aria-labelledby="plan-client-premium-title">
     <p className="kicker">PREPORUKA ZA TVOJ PROSTOR</p>
     <h2 id="plan-client-premium-title">Premium za klijente — uskoro dostupno</h2>
     {paidPrice}
     <p className="quota"><strong>{limit(true)}</strong> · uz aktivan paket</p>
     <p><strong className="decision">Provjeri ponude prije nego potpišeš.</strong> Uz Premium ćeš moći dobiti preporuku prema mjerama i budžetu te provjeriti do dvije stvarne ponude za isti projekt, uključujući ponude izvan RENOVE.</p>
     <ul>{plannedFeatures.client.map(feature => <li key={feature}>{feature}</li>)}</ul>
     <p className="launch-note"><strong>Kupnja još nije dostupna.</strong> Prikazane cijene su planirane; konačni porezni i naplatni uvjeti bit će potvrđeni prije aktivacije. Besplatni ogledni plan nije preporuka za tvoj prostor. Personalizirani plan i provjera tvojih ponuda još nisu dostupni.</p>
     <div className="client-plan-links">
      <a className="btn lime" href="#primjer-osobnog-plana">Pogledaj ogledni plan</a>
      <a className="btn light" href="#primjer-usporedbe">Primjer usporedbe ponuda</a>
      <Link className="btn light" href="/kalkulator#calc-premium-title">Primjer plana troškova</Link>
      <Link className="btn light" href="/inspiracija#studio-title">Primjer plana prostora</Link>
     </div>
    </article>}
   </section>
   {sandboxEnabled&&<section className="panel" aria-label="Izolirana testna naplata">
    <strong>SANDBOX · isključivo testna naplata, bez stvarne naplate i poreznih postavki.</strong>
    <p>Proba pokriva mjesečnu pretplatu prijavljenog profila.</p>
    <button type="button" disabled={testBusy||annual||audience!==initialAudience} onClick={()=>openSandbox("checkout")}>Pokreni testnu naplatu</button>
    {testMessage&&<p role="status">{testMessage}</p>}
   </section>}
   {contractor && <ProExample />}
   {!contractor && <section id="primjer-osobnog-plana" className="personal-example" aria-labelledby="personal-example-title">
    <div><p className="kicker">IZMIŠLJEN PRIMJER · Premium za klijente · Uskoro dostupno</p><h2 id="personal-example-title">Prvo riješi raspored. Onda biraj pločice.</h2><p>Kupaonica od 4,5 m², zamjena kade tušem, postojeći odvod zasad ostaje. Ovo je primjer preporuke, ne tehnički nacrt.</p></div>
    <ol>
     <li><strong>01 · Provjeri mjere i odvod</strong><p>Izmjeri širinu prolaza i otvaranje vrata. Majstor na licu mjesta potvrđuje položaj odvoda i može li se postići potreban pad.</p></li>
     <li><strong>02 · Usporedi dva rješenja</strong><p>Ako ima mjesta za dovoljno dugu zaštitu od prskanja, razmotri walk-in sa svijetlim pločicama. Ako nema, kompaktniji zatvoreni tuš smanjuje prskanje i ostavlja suši prolaz.</p></li>
     <li><strong>03 · Traži ponude za isti opseg</strong><p>U isti popis stavi demontažu, odvoz, pripremu, hidroizolaciju, keramiku i montažu. Svaki izvođač neka označi što uključuje i navede konačni iznos.</p></li>
    </ol>
   </section>}
   {!contractor && <section id="primjer-usporedbe" className="demo offer-demo" aria-labelledby="example-compare-title">
    <div>
     <p className="kicker">IZMIŠLJEN PRIMJER · Premium za klijente · Uskoro dostupno</p>
     <h2 id="example-compare-title">Koja je ponuda za kupaonicu stvarno jeftinija?</h2>
     <p className="muted">Obje ponude odnose se na istu kupaonicu, površinu i format pločica. Ponuda A na prvi pogled ima nižu cijenu. Provjeri što ulazi u zbroj.</p>
    </div>
    <div className="findings">
     <label className="option">
      <input type="checkbox" checked={clarified} onChange={event => setClarified(event.target.checked)} aria-controls="offer-items offer-result" />
      Uključi pojašnjenje izvođača A
     </label>
     <p className="offer-takeaway" id="offer-result" role="status" aria-atomic="true">
      {clarified ? <>
       <strong>Za isti opseg ponuda B je povoljnija.</strong> U ovom izmišljenom primjeru izvođač A dodao je hidroizolaciju, odvoz i PDV. Tek sada oba zbroja pokrivaju iste radove.
      </> : <>
       <strong>Ukupne cijene još nisu usporedive.</strong> Možeš usporediti polaganje i fugiranje. Za konačnu odluku zatraži potvrdu hidroizolacije, odvoza i ukupne cijene s PDV-om.
      </>}
     </p>
     <div id="offer-items">
      {offerItems.map(({work, a, b, clarified: updated}) => (
       <article className="comparison-row" key={work}>
        <h3>{work}<span>{!updated || clarified ? "Usporedivo" : "Provjeri prije usporedbe"}</span></h3>
        <dl>
         <div><dt>Ponuda A{clarified && updated ? " · pojašnjenje" : ""}</dt><dd>{clarified && updated ? updated : a}</dd></div>
         <div><dt>Ponuda B</dt><dd>{b}</dd></div>
        </dl>
       </article>
      ))}
     </div>
    </div>
    <div className="offer-questions">
     <h3>Što pitati izvođača</h3>
     <ul>{contractorQuestions.map(question => <li key={question}>{question}</li>)}</ul>
     <button type="button" className="light" onClick={copyQuestions}>Kopiraj pitanja</button>
     <p role="status">{copyStatus}</p>
    </div>
   </section>}
   <section className="faq" aria-labelledby="plan-faq">
    <h2 id="plan-faq">Česta pitanja</h2>
    <details><summary>Treba li mi pretplata za upit ili običnu ponudu?</summary><p>Ne. Klijenti mogu poslati upit, a izvođači na paketu Free mogu poslati jednu novu ponudu mjesečno. Izmjena već poslane ponude ne troši dodatnu kvotu.</p></details>
    {contractor ? <>
     <details><summary>Kada se obnavlja broj ponuda?</summary><p>Prvog dana svakog mjeseca u ponoć po hrvatskom vremenu. Neiskorištene ponude ne prenose se u sljedeći mjesec. I uz godišnji Pro vrijedi mjesečna kvota.</p></details>
     <details><summary>Što se mijenja za izvođača bez Pro paketa?</summary><p>I dalje možeš besplatno urediti javni profil, pregledati upite, razmjenjivati poruke te ručno sastaviti i poslati ponudu. Predviđene dodatne mogućnosti odnose se na pripremu ponuda, profesionalni PDF izvoz i evidenciju radova. Planirani projektni PDF obuhvaća dogovorene podatke i dokumentaciju primopredaje, bez privatnih poruka i internih bilješki.</p></details>
     <details><summary>Mogu li već spremiti svoj predložak?</summary><p>Još ne. U oglednom predlošku možeš promijeniti tko nabavlja pločice i vidjeti kako se mijenja opis radova. Primjer se ne sprema.</p></details>
    </> : <>
     <details><summary>Moram li kupiti Premium za pokretanje projekta?</summary><p>Ne. Besplatno vodiš jedan aktivan projekt. Kad ga dovršiš ili otkažeš, možeš otvoriti novi. I nacrt se broji kao aktivan projekt. Običan ispis iz preglednika sada radi bez Premiuma. Izrada zasebnog profesionalnog PDF izvještaja planirana je za Premium; još nije dostupna.</p></details>
     <details><summary>Mogu li provjeriti ponudu dobivenu izvan RENOVE?</summary><p>Da. U svom projektu možeš besplatno dodati PDF ili fotografiju ponude i ručno usporediti pojedine stavke s dostupnim referentnim cijenama. Detaljna provjera opsega i PDV-a za dvije ponude dio je planiranog paketa Premium za klijente. Uskoro dostupno.</p></details>
    </>}
    <details><summary>Jesu li radovi uključeni u cijenu RENOVA-e?</summary><p>Ne. Opseg, cijenu i uvjete radova dogovaraš izravno s drugom stranom.</p></details>
   </section>
  </div>
   <style jsx>{`
    .catalog{
      --forest:#173f30;--olive:#52683d;--line:#bcc7b4;--cream:#f6f5ea;
      color:var(--forest);background:#fafaf5;padding:0 0 clamp(40px,7vw,96px);
      line-height:1.5;overflow-wrap:break-word;
    }
    .billing-period{display:flex;gap:4px;padding:4px;width:fit-content;max-width:100%;margin:16px auto 24px;border:1px solid var(--line);border-radius:28px;background:#fff}
    .catalog .billing-period button,.catalog .billing-period button:not(:disabled):hover{transition:none;transform:none;box-shadow:none;border:0;background:transparent;color:#203d33;min-height:44px;padding:8px 16px;font-size:.92rem;font-weight:650;border-radius:22px;cursor:pointer}
    .catalog .billing-period button[aria-pressed=true],.catalog .billing-period button[aria-pressed=true]:not(:disabled):hover{background:#183d31;color:#fff}.billing-period button:focus-visible{outline:3px solid #769049;outline-offset:2px}
    .plan-price{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;margin:12px 0 2px}.plan-price strong{font-size:clamp(2rem,4vw,3rem);letter-spacing:-.06em;line-height:1}.plan-price span,.annual-price{font-size:.875rem;opacity:.85}.annual-price{margin:0 0 12px}.quota{border-block:1px solid currentColor;padding:12px 0;margin:12px 0;font-size:.95rem}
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
    .pricing-hero>p span{display:block;color:var(--forest);font-weight:750;margin-top:8px}
    .audience,.price-grid,.demo,.comparison-row dl{
      display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
    }
    .audience{position:relative;isolation:isolate;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
    .audience:after{content:"";position:absolute;z-index:2;pointer-events:none;inset:auto auto 0 0;width:50%;height:3px;background:#a0b76b;transform:translateX(0)}
    .audience[data-audience=client]:after{transform:translateX(100%)}
    .personal-example{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(16px,4vw,48px);margin-top:24px;padding:clamp(18px,3vw,34px);border:1px solid var(--line);background:#f5efdf;scroll-margin-top:16px}
    .personal-example h2{margin:8px 0;font:800 clamp(1.38rem,3vw,2.1rem)/1.12 Manrope,Arial,sans-serif;letter-spacing:-.04em}
    .personal-example ol{list-style:none;padding:0;margin:0}
    .personal-example li{border-top:1px solid var(--line);padding:10px 0}
    .personal-example li p{margin:3px 0;color:#3f5749;font-size:.94rem}
    @media(max-width:800px){.personal-example{grid-template-columns:minmax(0,1fr)}}
    @media(prefers-reduced-motion:no-preference){
     .audience:after{transition:transform 180ms cubic-bezier(.22,.75,.22,1)}
     .catalog .audience button{transition:transform 100ms ease}
     .catalog .audience button:active{transform:scale(.985)}
    }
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
    .tier.premium{background:var(--cream)}
    .tier .kicker{display:flex;align-items:center;gap:9px;letter-spacing:.09em;color:#344f38}
    .tier .kicker{padding-bottom:12px;border-bottom:1px solid #becab6}
    .tier h2,.demo h2,.faq h2{
      font:800 clamp(1.9rem,3.3vw,2.85rem)/1.09 Manrope,Arial,sans-serif;letter-spacing:-.05em;
      margin:14px 0 0;color:inherit;text-wrap:balance;
    }
    .tier h2{font-size:clamp(1.6rem,2.7vw,2.18rem);line-height:1.14;letter-spacing:-.04em}
    .tier h2+p,.demo .muted,.faq p{margin:14px 0 0;color:#3f5749;max-width:65ch}
    .tier ul,.offer-questions ul{margin:20px 0 22px;padding:0;list-style:none}
    .tier li,.offer-questions li{
      position:relative;line-height:1.45;padding:11px 0 11px 22px;border-top:1px solid #becab6;
    }
    .tier li:before,.offer-questions li:before{
      position:absolute;content:"";left:1px;top:1.33em;width:10px;height:1px;background:var(--olive);
    }
    .decision{display:block;color:var(--forest);font-size:1.14rem;line-height:1.3;margin-bottom:8px}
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
    .demo,.faq{margin-top:clamp(42px,6vw,84px)}
    .faq h2{margin:0 0 16px}
    .findings{min-width:0}
    .findings .option{margin:0;padding:6px 0 16px}
    .findings h3 span{display:block;margin-top:6px;font:700 .82rem/1.45 "DM Sans",sans-serif;letter-spacing:0;color:#41583a}
    .comparison-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,3fr);border-top:1px solid var(--line)}
    .comparison-row:last-child{border-bottom:1px solid var(--line)}
    .comparison-row h3,.demo h3{margin:0;font:800 1.16rem/1.3 Manrope,Arial,sans-serif;letter-spacing:-.03em}
    .comparison-row h3{padding:22px 12px 15px 0}
    .comparison-row dl{margin:0}
    .comparison-row dl>div{padding:22px}
    .comparison-row dl>div:last-child{background:#f7f7ee}
    .comparison-row dt{color:var(--olive);font-size:.78rem;font-weight:700;letter-spacing:.04em}
    .comparison-row dd{margin:6px 0 0;line-height:1.48}
    .demo{
      scroll-margin-top:20px;align-items:start;background:#e9efe2;padding:clamp(22px,3.5vw,44px);
      gap:clamp(20px,3vw,38px);
    }
    .offer-demo{grid-template-columns:minmax(0,1fr)}
    .offer-questions ul{margin:14px 0 0}
    .option{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer;font-weight:700;margin:0 0 14px}
    .option input{width:22px;height:22px;margin:0;flex:none;accent-color:var(--forest)}
    .offer-takeaway{margin:0 0 18px;padding:18px 20px;background:#fffef9;border-left:3px solid var(--forest);line-height:1.5}
    .offer-takeaway strong{display:block;margin-bottom:5px;font:800 1.16rem/1.3 Manrope,Arial,sans-serif;letter-spacing:-.025em}
    .offer-questions,.offer-questions li{user-select:text}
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
      .comparison-row h3{padding:17px 0 10px}
      .findings h3 span{margin-top:2px}
      .comparison-row dl>div{padding:14px}
      .comparison-row dl>div:first-child{padding-left:0}
    }
    @media(max-width:530px){
      .catalog .audience button{font-size:.95rem;padding:12px 8px}
      .audience button small{font-size:.72rem}
      .tier,.demo{padding:22px 16px}
      .tier .kicker{font-size:.65rem;letter-spacing:.06em}
      .tier ul{margin:14px 0}
      .tier li,.offer-questions li{font-size:.94rem;padding-block:9px}
      .tier li:before,.offer-questions li:before{top:1.22em}
      .client-plan-links{flex-direction:column;gap:0}
      .comparison-row dl{grid-template-columns:1fr}
      .comparison-row dl>div{padding:10px 0 16px}
      .comparison-row dl>div:last-child{padding:10px 12px;margin-bottom:16px;border-left:2px solid #829474}
      .comparison-row dd{font-size:.94rem}
    }
    @media(prefers-reduced-motion:reduce){
      .catalog :global(a),.catalog button{transition:none!important}
    }
   `}</style>
  </main>
 );
}
