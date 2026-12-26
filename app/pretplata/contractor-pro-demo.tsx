"use client";

import {useState} from "react";
import styles from "./contractor-pro-demo.module.css";

type Stage = "two" | "three" | "four" | "pro";
const flow = {
 two: {used: 2, limit: 3, button: "Isprobaj slanje 3. ponude", next: "three", note: "Dovrši ponudu. Nacrti i ispravci iste ponude ne troše novo slanje."},
 three: {used: 3, limit: 3, button: "Isprobaj slanje 4. ponude", next: "four", note: "Treća ponuda je poslana u demonstraciji. Postojeće ponude i dogovoreni poslovi ostaju dostupni."},
 four: {used: 3, limit: 3, button: "Vidi što Pro daje baš sada", next: "pro", note: "U pravom proizvodu četvrta bi ostala spremljena kao nacrt. Izvođač bi mogao uzeti Pro ili pričekati novi mjesec."},
 pro: {used: 4, limit: 30, button: "", next: "pro", note: "Primjer Pro paketa: četvrta je sada poslana i ostaje još 26 slanja za ovaj mjesec. Konačna Pro kvota još nije potvrđena."},
} as const satisfies Record<Stage, {used:number; limit:number; button:string; next:Stage; note:string}>;

export default function ContractorProDemo(){
 const [stage,setStage]=useState<Stage>("two");
 const [showPlan,setShowPlan]=useState(false);
 const step=flow[stage];
 return (
  <section id="pro-demo" className={styles.demo} aria-labelledby="pro-demo-title">
   <p className={styles.eyebrow}>DEMONSTRACIJA · BEZ KUPNJE I SLANJA</p>
   <h2 id="pro-demo-title">Kad ti zatreba četvrta ponuda</h2>
   <p>Isprobaj na primjeru kako bi izgledao prelazak s besplatnog paketa na Pro.</p>
   <div className={styles.grid}>
    <article className={styles.card}>
     <h3>Mjesečni brojač ponuda</h3>
     <div aria-live="polite">
      <p className={styles.counter}>{step.used} od {step.limit} poslano</p>
      <p>{step.note}</p>
     </div>
     <div className={styles.actions}>
      {step.button && <button className="btn lime" type="button" onClick={()=>setStage(step.next)}>{step.button}</button>}
      {stage!=="two" && <button className="btn light" type="button" onClick={()=>setStage("two")}>Vrati na početak</button>}
     </div>
    </article>
    <article className={styles.card}>
     <h3>Od prihvaćene ponude do plana radova</h3>
     <p>Primjer buduće Pro mogućnosti: od stavki iz ponude nastaje popis faza i zadataka koje izvođač može urediti.</p>
     <button type="button" className="btn light" aria-expanded={showPlan} aria-controls="pro-demo-work-plan" onClick={()=>setShowPlan(!showPlan)}>{showPlan?"Sakrij primjer plana":"Vidi primjer plana"}</button>
     <ol id="pro-demo-work-plan" hidden={!showPlan}>
      <li><strong>Priprema:</strong> izmjeri kupaonicu i zaštiti prolaz.</li>
      <li><strong>Izvedba:</strong> ukloni stare pločice, pripremi podlogu i postavi nove.</li>
      <li><strong>Završetak:</strong> fugiranje, čišćenje i pregled s klijentom.</li>
     </ol>
    </article>
   </div>
  </section>
 );
}
