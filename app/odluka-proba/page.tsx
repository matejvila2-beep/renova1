"use client";
import {useState} from "react";
import Link from "next/link";
import {compareBathroomOffers,examples} from "@/lib/bathroom-offer-decision";
import styles from "./report.module.css";
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR",maximumFractionDigits:2});
const currency=(n:number)=>euro.format(n/100);
const tax={included:"PDV uključen",excluded:"PDV nije uključen",unknown:"PDV nije naveden"};
export default function BathroomDecisionDemo(){
 const [choice,choose]=useState(0);
 const demo=examples[choice];
 const result=compareBathroomOffers(demo.a,demo.b);
 return <main className={styles.main}>
  <header className={styles.header}>
   <small>RENOVA PREMIUM · PROBA</small>
   <h1>Prije nego prihvatiš ponudu.</h1>
   <p>Usporedi dva izmišljena primjera za istu kupaonicu. Bez prijave, učitavanja dokumenata ili plaćanja.</p>
  </header>
  <div className={styles.selector} aria-label="Primjer za usporedbu">
   {examples.map((x,i)=><button type="button" key={x.id} aria-pressed={i===choice} onClick={()=>choose(i)}>{x.label}</button>)}
  </div>
  <section className={styles.panel} aria-live="polite">
   <small>ŠTO MOŽEMO ZAKLJUČITI</small><h2>{result.headline}</h2>
   <p>{result.comparable
    ? result.cheaper ? "Ponuda "+result.cheaper+" ima "+currency(result.difference)+" niži navedeni iznos uz isti popis stavki. Još provjeri količine, materijale i jamstvo." : "Navedeni ukupni iznosi su jednaki."
    : demo.a.tax==="included"&&demo.b.tax==="included" ? "Na papiru je razlika "+currency(result.difference)+". To još nije potvrđena ušteda." : "Ne računamo uštedu dok nemamo usporedive konačne iznose."}</p>
   <div className={styles.offers}>{[demo.a,demo.b].map((x,i)=><div key={i}><span>Ponuda {i===0?"A":"B"}</span><strong>{currency(x.total)}</strong><small>{tax[x.tax]}</small></div>)}</div>
  </section>
  <section className={styles.panel}><h2>Stavka po stavka</h2>
   <table><thead><tr><th scope="col">Radovi</th><th scope="col">Ponuda A</th><th scope="col">Ponuda B</th></tr></thead>
    <tbody>{result.rows.map(row=><tr key={row.id}><th scope="row">{row.label}</th>{[row.a,row.b].map((line,i)=><td key={i} className={line.state!=="priced"?styles.flag:undefined}>{line.state==="priced"&&line.cents!==undefined?currency(line.cents):line.state==="excluded"?"Nije uključeno":"Nije navedeno"}</td>)}</tr>)}</tbody>
   </table>
  </section>
  <section className={styles.panel}><h2>Što pitati prije odluke</h2><ol>{result.questions.map(q=><li key={q}>{q}</li>)}</ol></section>
  <footer><p>Proba koristi samo izmišljene podatke i pravila za izračun. AI čitanje stvarnih ponuda nije uključeno.</p><Link href="/pilot/osijek-kupaonica/usporedba">Otvori besplatnu ručnu usporedbu →</Link></footer>
 </main>
}
