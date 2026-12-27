"use client";
import {useState} from "react";
import Link from "next/link";
import {toCents} from "@/lib/osijek-quote-compare";
import {bathroomPlanScopes,buildPremiumBathroomPlan,premiumPlanCsv,type BathroomPlanScope} from "@/lib/client-premium-bathroom";
import styles from "../odluka-proba/report.module.css";
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const money=(cents:number)=>euro.format(cents/100);
const steps=[
 {heading:"1. Isplaniraj faze",text:"Odaberi što renoviraš. Pogledaj što treba provjeriti prije zatvaranja zidova ili polaganja pločica.",href:"/faze-proba",action:"Isprobaj plan faza"},
 {heading:"2. Provjeri dvije ponude",text:"Vidi izvorni tekst po stranicama. Ako odvoz, hidroizolacija ili PDV nisu jasni, rezultat ostaje zaključan.",href:"/dvije-ponude-proba",action:"Usporedi dva PDF-a s tekstom"},
 {heading:"3. Razjasni nedostajuće stavke",text:"Na oglednoj dopuni provjeri kako se cijena mijenja kad izvođač doda odvoz i hidroizolaciju.",href:"/provjera-ponude-proba",action:"Potvrdi stavke na primjeru"},
];
export default function BathroomPremiumProject(){
 const [budget,setBudget]=useState("5000");
 const [scope,setScope]=useState<BathroomPlanScope>("full");
 const scopedPlan=buildPremiumBathroomPlan(budget,scope);
 function downloadSample(){
  if(!scopedPlan)return;
  const url=URL.createObjectURL(new Blob([premiumPlanCsv(scopedPlan)],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;link.download="RENOVA-ogledni-plan-kupaonice.csv";link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 const cents=toCents(budget);
 const offer=486000;
 const delta=cents===null?null:cents-offer;
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · OGLEDNI PROJEKT</small>
   <h1>Kupaonica, od plana do odluke.</h1><p>Ogledni projekt: Osijek · 5,5 m² · izmišljeni podaci, bez prijave i naplate.</p>
  </header>
  {steps.map(s=><section className={styles.panel} key={s.href}>
   <h2>{s.heading}</h2><p>{s.text}</p><Link href={s.href}>{s.action} →</Link>
   {s.href==="/dvije-ponude-proba"&&<p><Link href="/sken-usporedba-proba">Usporedi dvije fotografije ili skena →</Link></p>}
  </section>)}
  <section className={styles.panel}>
   <h2>4. Provjeri stane li ponuda u budžet</h2>
   <p>Za ovu provjeru uzet je iznos iz ogledne ponude A: <strong>{money(offer)}</strong> s uključenim PDV-om. Ovo nije procjena tržišne cijene.</p>
   <label htmlFor="project-preview-budget">Primjer budžeta u eurima</label>{" "}
   <input id="project-preview-budget" value={budget} inputMode="decimal" maxLength={10} aria-describedby="project-preview-result" aria-invalid={budget!==""&&cents===null}
    onChange={e=>setBudget(e.target.value)} />
   <p id="project-preview-result" role="status">{delta===null?"Upiši broj bez točke za tisućice, npr. 5000 ili 5000,50.":delta<0
    ?"Ogledna ponuda prelazi budžet za "+money(-delta)+".":delta===0?"Ogledna ponuda točno je na granici budžeta.":"U odnosu na oglednu ponudu ostaje "+money(delta)+" u budžetu."}</p>
   <small>Razlika ne uključuje ostale troškove projekta, rezervu ni naknadne radove.</small>
  </section>
  <section className={styles.panel}>
   <h2>Isprobaj raspodjelu budžeta prema opsegu</h2>
   <label htmlFor="premium-scope-demo">Opseg u oglednom projektu</label>{" "}
   <select id="premium-scope-demo" value={scope} onChange={e=>setScope(e.target.value as BathroomPlanScope)}>
    {Object.entries(bathroomPlanScopes).map(([id,label])=><option key={id} value={id}>{label}</option>)}
   </select>
   <p>Okvirna raspodjela unesenog budžeta; nije procjena tržišne cijene. Odabrani opseg ne mijenja ukupni iznos iz ogledne ponude iznad.</p>
   <div aria-live="polite">{scopedPlan?<ul>{scopedPlan.items.map(item=><li key={item.phase}><strong>{item.phase}: {money(item.amountCents)}</strong><br/>Materijali za provjeru: {item.materials}<br/>{item.measure}</li>)}</ul>:<p>Za raspodjelu unesi budžet od 100 € do 1.000.000 €.</p>}</div>
   {scopedPlan&&<button type="button" onClick={downloadSample}>Preuzmi ogledni plan (CSV)</button>}
  </section>
  <footer><Link href="/sken-ponuda-proba">Probaj i čitanje skenirane ponude →</Link><p>Ovo su povezane probe. Ne otvaraju tvoj stvarni projekt, ne spremaju podatke i ne pozivaju AI.</p></footer>
 </main>
}
