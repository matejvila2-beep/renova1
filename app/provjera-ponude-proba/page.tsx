"use client";
import {useState} from "react";
import Link from "next/link";
import {getReviewedOffer,initialSelection,reviewItems,type Decision,type ItemId,type Selection} from "@/lib/bathroom-review-demo";
import styles from "../odluka-proba/report.module.css";
import reviewStyles from "./review.module.css";
const formatter=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const currency=(cents:number)=>formatter.format(cents/100);
export default function ReviewOfferDemo(){
 const [hasSupplement,setSupplement]=useState(false);
 const [selection,setSelection]=useState<Selection>(initialSelection);
 const result=getReviewedOffer(selection,hasSupplement);
 function select(item:ItemId,value:Decision){setSelection(prev=>({...prev,[item]:value}));}
 function toggle(){setSupplement(x=>!x);setSelection(initialSelection);}
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · INTERAKTIVNA PROBA</small>
   <h1>Provjeri stavke prije odluke.</h1><p>Dvije izmišljene ponude za kupaonicu. Bez prijave, pravih dokumenata i naplate.</p>
  </header>
  <section className={styles.panel} aria-live="polite">
   <small>REZULTAT USPOREDBE</small>
   {result.ready?<><h2>{result.cheaper?"Ponuda "+result.cheaper+" niža je za "+currency(result.difference):"Navedene cijene su jednake"}</h2>
   <p>S potvrđenim odvozom i hidroizolacijom ponuda B iznosi {currency(result.quoteB)}, a ponuda A {currency(result.quoteA)}. Oba iznosa uključuju PDV.</p>
   <small>Provjeri i odgovaraju li količine, materijali i jamstvo.</small></>
   :<><h2>Razlika u cijeni još nije dostupna</h2><p>{result.needsReview.map(item=>item.name).join(" i ")}: treba potvrda da su obuhvaćeni i po kojoj cijeni.</p></>}
  </section>
  <section className={styles.panel}>
   <h2>1. Otvori pisanu dopunu</h2>
   <p>U ovoj probi dopuna predstavlja odgovor izvođača. Bez nje ne možeš potvrditi cijene.</p>
   <button type="button" aria-expanded={hasSupplement} className={reviewStyles.button} onClick={toggle}>{hasSupplement?"Ukloni primjer dopune":"Učitaj primjer dopune"}</button>
   {hasSupplement&&<p role="status">Primjer dopune je učitan. Provjeri i potvrdi oba retka ispod.</p>}
  </section>
  <section className={styles.panel}>
   <h2>2. Pregledaj označene stavke</h2>
   {reviewItems.map(item=><fieldset className={reviewStyles.fieldset} key={item.id}>
    <legend>{item.name}</legend>
    <p className={reviewStyles.quote}><small>{item.source}</small><br/>{item.original}</p>
    {hasSupplement&&<p className={reviewStyles.extra}>{item.additional}</p>}
    <label htmlFor={"verify-"+item.id}>Status stavke: {item.name}</label>
    <select id={"verify-"+item.id} value={selection[item.id]} onChange={e=>select(item.id,e.target.value as Decision)}>
     <option value="pending">Još nije potvrđeno</option>
     <option value="outside">Ostaje izvan ponude</option>
     {hasSupplement&&<option value="documented">Potvrdi prema pisanoj dopuni</option>}
    </select>
   </fieldset>)}
  </section>
  <footer><p>Proba ne prenosi podatke i ne sprema odabir. Ne provodi AI čitanje stvarnih ponuda.</p><Link href="/odluka-proba">Vidi prvi primjer izvještaja →</Link></footer>
 </main>
}
