"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Audience = "client" | "contractor";

const freeFeatures = {
 contractor: ["Javni profil s uslugama i područjem rada", "Pregled upita i ručno sastavljanje ponuda", "Poruke i praćenje dogovorenih poslova"],
 client: ["Kalkulator okvirnog budžeta i trajanja", "Inspiracija, filtri i favoriti na ovom uređaju", "Priprema projekta, upiti, ponude i praćenje radova"],
};

const comparison = {
 contractor: [
  ["Izrada ponude", "Svaku ponudu sastavljaš ručno.", "Novu ponudu pokreneš iz spremljenog predloška."],
  ["Poslovi koji se ponavljaju", "Stavke, cijene i uvjete upisuješ za svaki posao.", "U kopiji brzo prilagodiš količine, cijene i uvjete. Izvornik ostaje isti."],
  ["Slanje klijentu", "Ti pregledavaš i šalješ ponudu.", "Isto. Pro ne šalje ništa bez tebe."],
 ],
 client: [
  ["Troškovi", "Okvirni raspon cijene i trajanja radova.", "Za kupaonicu: budžet po fazama, nepoznati troškovi označeni i plan za izvoz."],
  ["Plan za prostor", "Ideje, filtri i favoriti.", "Za podržane prostorije: koraci, popis materijala i mjere koje treba provjeriti."],
  ["Projekt i ponude", "Možeš pripremiti projekt, poslati upit i pregledati ponude.", "Isto. Za osnovni projekt i upite nije potrebna kupnja."],
 ],
} as const;

export default function PlanCatalog({initialAudience}:{initialAudience:Audience}) {
 const [audience, setAudience] = useState<Audience>(initialAudience);
 const [materials, setMaterials] = useState(false);

 useEffect(() => {
  const sync = () => setAudience(new URLSearchParams(location.search).get("audience") === "client" ? "client" : "contractor");
  sync();
  window.addEventListener("popstate", sync);
  return () => window.removeEventListener("popstate", sync);
 }, []);

 function changeAudience(value: Audience) {
  setAudience(value);
  history.replaceState(history.state, "", value === "client" ? "/pretplata?audience=client" : "/pretplata");
 }

 const contractor = audience === "contractor";
 return (
  <main className="page"><div className="wrap">
   <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">Moj račun</Link></nav>
   <header className="pricing-hero">
    <p className="kicker">RENOVA / PAKETI</p>
    <h1 id="glavni-sadrzaj" tabIndex={-1}>Što dobivaš s RENOVA-om?</h1>
    <p>Usporedi što možeš besplatno već danas i što plaćeni paket dodaje. Oba plaćena paketa još su u pripremi.</p>
   </header>
   <div className="audience" role="group" aria-label="Prikaži pakete za">
    <button type="button" aria-pressed={contractor} onClick={() => changeAudience("contractor")}>Izvodim radove</button>
    <button type="button" aria-pressed={!contractor} onClick={() => changeAudience("client")}>Renoviram dom</button>
   </div>
   <section className="price-grid" aria-label={contractor ? "Paketi za izvođače" : "RENOVA za klijente"}>
    <article className="tier">
     <p className="kicker">DOSTUPNO SADA</p>
     <h2>Besplatno <span className="price">0 €</span></h2>
     <p>{contractor ? "Izradi profil, odgovori na upite i ručno sastavi ponudu. Bez kartice." : "Isplaniraj zahvat i prati dogovore na jednom mjestu."}</p>
     <ul>{freeFeatures[audience].map(feature => <li key={feature}>{feature}</li>)}</ul>
     <Link className="btn light" href={contractor ? "/prijava?role=contractor" : "/novi-projekt"}>{contractor ? "Izradi besplatan profil" : "Započni svoj projekt"}</Link>
    </article>
    {contractor && <article className="tier pro">
     <p className="kicker">PRO U PRIPREMI · KUPOVNJA NIJE OTVORENA</p>
     <h2>Pro: ponude bez prepisivanja</h2>
     <p>Često šalješ slične ponude? Spremi stavke kao svoj predložak. Za sljedeći posao promijeni količine, cijene i uvjete umjesto da počinješ ispočetka.</p>
     <ul><li>Privatni predlošci za radove koje ponavljaš</li><li>Kopija predloška kao početak nove ponude, bez mijenjanja izvornika</li><li>Ti provjeravaš i šalješ ponudu. Ništa se ne šalje samo.</li></ul>
     <a className="btn lime" href="#primjer-predloska">Pogledaj primjer predloška</a>
    </article>}
    {!contractor && <article className="tier pro" aria-labelledby="plan-client-premium-title">
     <p className="kicker">PREMIUM ZA KLIJENTE · U PRIPREMI</p>
     <h2 id="plan-client-premium-title">Premium: detaljniji plan radova i budžeta</h2>
     <p>Za klijente koji žele razraditi detalje prije kupnje materijala ili prihvaćanja ponude.</p>
     <ul><li>Razrada troškova po fazama kupaonice, s označenim nepoznatim stavkama i izvozom</li><li>Osobni plan inspiracije za podržane prostorije: koraci, materijal i provjere mjera</li><li>Osnovni kalkulator, upiti i pregled ideja ostaju besplatni</li></ul>
     <p><strong>Kupnja još nije dostupna.</strong> Pogledaj besplatne primjere prije odluke.</p>
     <div className="client-plan-links"><Link className="btn lime" href="/kalkulator#calc-premium-title">Primjer plana troškova</Link><Link className="btn light" href="/inspiracija#studio-title">Primjer plana prostora</Link></div>
    </article>}
   </section>
   <section className="comparison" aria-labelledby="plan-comparison">
    <h2 id="plan-comparison">Što konkretno dobivaš plaćanjem?</h2>
    <p>{contractor ? "Pro je najkorisniji ako često sastavljaš slične ponude." : "Premium je zamišljen za trenutak kad trebaš detalje prije kupnje materijala ili dogovora o radovima."}</p>
    {comparison[audience].map(([label, free, paid]) => (
     <article className="comparison-row" key={label}>
      <h3>{label}</h3>
      <dl>
       <div><dt>Besplatno · sada</dt><dd>{free}</dd></div>
       <div><dt>{contractor ? "Pro" : "Premium"} · u pripremi</dt><dd>{paid}</dd></div>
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
     <details><summary>Dobivam li više upita ako uzmem Pro?</summary><p>Ne. Pro je alat za pripremu ponuda, a ne kupnja upita, boljeg mjesta u imeniku ili zajamčenog posla.</p></details>
     <details><summary>Kada mogu kupiti Pro?</summary><p>Paket još nije u prodaji. Cijena, obnova i način otkazivanja bit će vidljivi prije plaćanja.</p></details>
    </>}
    {!contractor&&<details><summary>Moram li kupiti Premium za pokretanje projekta?</summary><p>Ne. Osnovno planiranje, slanje upita i pregled ponuda možeš koristiti bez plaćanja. Premium još nije u prodaji.</p></details>}
    <details><summary>Jesu li radovi uključeni u cijenu RENOVA-e?</summary><p>Ne. Opseg, cijenu i uvjete radova dogovaraš izravno s drugom stranom.</p></details>
   </section>
  </div>
   <style jsx>{`
    .pricing-hero{margin:clamp(20px,5vw,56px) 0 18px;padding:clamp(20px,5vw,54px);background:#173d2e;border-radius:22px;color:#f8fff8}
    .pricing-hero h1{color:inherit;font-size:clamp(1.95rem,6vw,4rem);line-height:1.04;letter-spacing:-.04em;margin:.22em 0}
    .pricing-hero p:last-child{margin-bottom:0}
    .kicker{color:#315d42;font-size:.73rem;font-weight:800;letter-spacing:.1em;margin:0}
    .pricing-hero .kicker,.pro .kicker{color:#dbf78b}
    .audience{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-width:440px;margin-bottom:16px}
    .audience button{min-height:44px;background:white;color:#214931;border:1px solid #809b88;box-shadow:none;padding:6px;white-space:normal}
    .audience button[aria-pressed=true]{background:#214931;color:#fff}
    .audience button:focus-visible,summary:focus-visible,.option input:focus-visible{outline:2px solid #237043;outline-offset:3px}
    .price-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px}
    .tier{border:1px solid #dfe8df;border-radius:20px;background:white;padding:clamp(17px,4vw,36px);display:flex;flex-direction:column;align-items:flex-start}
    .tier h2{color:inherit;margin:8px 0 0}.tier ul,.sample ul{line-height:1.55;padding-left:1.2em}.tier li+li,.sample li+li{margin-top:5px}
    .tier :global(.btn){min-height:44px;margin-top:auto;white-space:normal;text-align:center}
    .pro{background:#234d39;color:white;border-color:#234d39}
    .client-plan-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}
    .client-plan-links :global(.btn){max-width:100%;margin-top:0}
    .comparison{margin-top:24px;padding:clamp(16px,4vw,30px);border:1px solid #dfe8df;background:#fff;border-radius:20px}
    .comparison h2,.comparison p,.comparison h3,.comparison dl,.comparison dd{margin:0}
    .comparison h2{color:#173d2e}.comparison p{margin:6px 0 15px;color:#425b49}
    .comparison-row{border-top:1px solid #dfe8df;padding:12px 0;display:grid;grid-template-columns:minmax(135px,.75fr) minmax(0,2fr);gap:10px}
    .comparison-row h3{font-size:1rem;color:#173d2e}
    .comparison-row dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .comparison-row dl>div{background:#f6f7f3;border-radius:10px;padding:9px 10px}
    .comparison-row dl>div:last-child{background:#e8f3e7}
    .comparison-row dt{font-weight:800;font-size:.81rem;color:#274d36}
    .comparison-row dd{margin-top:3px;line-height:1.45;font-size:.9rem;overflow-wrap:anywhere}
    @media(max-width:640px){.comparison-row{grid-template-columns:1fr}}
    @media(max-width:360px){.comparison-row dl{grid-template-columns:1fr;gap:6px}}
    .price{white-space:nowrap;font-size:.8em;margin-left:.35em}
    .demo{scroll-margin-top:24px;padding:clamp(16px,4vw,32px);background:#edf5eb;border-radius:20px;margin-top:24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px}
    .demo h2{margin:.4em 0}.sample{background:white;border:1px solid #dfe8df;border-radius:14px;padding:14px}
    .sample h3{margin:10px 0 0}.sample ul{margin:.5em 0 0}.option{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:700;cursor:pointer}
    .option input{width:20px;height:20px;flex:none;accent-color:#234d39}
    .faq{margin:26px 0 48px}.faq details{border-bottom:1px solid #dce5dc;padding:8px 0}.faq summary{cursor:pointer;min-height:44px;padding:10px 0;font-weight:700}
    .faq details p{margin:4px 0 12px}
   `}</style>
  </main>
 );
}
