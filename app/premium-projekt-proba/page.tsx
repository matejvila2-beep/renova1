"use client";
import {useState} from "react";
import Link from "next/link";
import {toCents} from "@/lib/osijek-quote-compare";
import styles from "../odluka-proba/report.module.css";
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const money=(cents:number)=>euro.format(cents/100);
const steps=[
 {heading:"1. Isplaniraj faze",text:"Odaberi što renoviraš. Pogledaj što treba provjeriti prije zatvaranja zidova ili polaganja pločica.",href:"/faze-proba",action:"Isprobaj plan faza"},
 {heading:"2. Pročitaj dvije ponude",text:"Vidi izvorni tekst po stranicama. Ako odvoz, hidroizolacija ili PDV nisu jasni, rezultat ostaje zaključan.",href:"/dvije-ponude-proba",action:"Isprobaj dva PDF-a"},
 {heading:"3. Razjasni nedostajuće stavke",text:"Na oglednoj dopuni provjeri kako se cijena mijenja kad izvođač doda odvoz i hidroizolaciju.",href:"/provjera-ponude-proba",action:"Potvrdi stavke na primjeru"},
];
export default function BathroomPremiumProject(){
 const [budget,setBudget]=useState("5000");
 const cents=toCents(budget);
 const offer=486000;
 const delta=cents===null?null:cents-offer;
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · OGLEDNI PROJEKT</small>
   <h1>Kupaonica, od plana do odluke.</h1><p>Ogledni projekt: Osijek · 5,5 m² · izmišljeni podaci, bez prijave i naplate.</p>
  </header>
  {steps.map(s=><section className={styles.panel} key={s.href}>
   <h2>{s.heading}</h2><p>{s.text}</p><Link href={s.href}>{s.action} →</Link>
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
  <footer><Link href="/sken-ponuda-proba">Probaj i čitanje skenirane ponude →</Link><p>Ovo su povezane probe. Ne učitavaju tvoj stvarni projekt, ne spremaju podatke i ne pokreću AI.</p></footer>
 </main>
}
