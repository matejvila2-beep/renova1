"use client";

import {useState} from "react";
import styles from "./pro-example.module.css";

export default function ProExample() {
 const [materials,setMaterials] = useState(false);
 const [removal,setRemoval] = useState(false);
 const [showOriginal,setShowOriginal] = useState(false);
 const changes = Number(materials) + Number(removal);
 const revised = changes > 0 && !showOriginal;

 function reset() {
  setMaterials(false);
  setRemoval(false);
  setShowOriginal(false);
 }

 return (
  <section className={styles.workbench} id="primjer-predloska" aria-labelledby="example-title" tabIndex={-1}>
   <div className={styles.editor}>
    <p className={styles.overline}>Pro za izvođače · uskoro</p>
    <h2 id="example-title">Klijent mijenja dogovor.<br/><em>Što se mijenja u ponudi?</em></h2>
    <p>U prvoj ponudi klijent kupuje pločice. Sad želi da ih nabaviš ti. Promijeni opseg i usporedi obje verzije.</p>
    <fieldset>
     <legend>Izmijeni oglednu ponudu</legend>
     <label>
      <input type="checkbox" checked={materials} aria-controls="pro-document" onChange={event=>{setMaterials(event.target.checked);setShowOriginal(false);}}/>
      Uključi i nabavu pločica
     </label>
     <label>
      <input type="checkbox" checked={removal} aria-controls="pro-document" onChange={event=>{setRemoval(event.target.checked);setShowOriginal(false);}}/>
      Dodaj utovar i odvoz šute
     </label>
    </fieldset>
    <p className={styles.note}>Izmišljeni primjer. Ništa se ne sprema niti šalje klijentu.</p>
   </div>
   <div id="pro-document" className={styles.document}>
    <div className={styles.sheetTop}>
     <span>Ogledna ponuda</span>
     <span>{revised ? "Verzija 02" : "Verzija 01"}</span>
    </div>
    <h3>Keramika u kupaonici</h3>
    <p className={styles.subtitle}>Opseg za klijenta</p>
    <ol aria-label="Stavke ponude">
     <li>Priprema podloge i postavljanje pločica</li>
     <li>Fugiranje i završno čišćenje</li>
     <li className={revised && materials ? styles.changed : undefined}>
      <span>{revised && materials ? "Nabava pločica prema dogovorenom modelu" : "Pločice nabavlja klijent"}</span>
      {revised && materials && <small>Izmijenjeno</small>}
     </li>
     {revised && removal && <li className={styles.changed}><span>Utovar i odvoz šute</span><small>Dodano</small></li>}
    </ol>
    <div className={styles.log} role="status" aria-atomic="true">
     <strong>{changes === 0 ? "Početni dogovor" : showOriginal ? "Prva verzija" : "Promjene za klijenta"}</strong>
     {changes === 0 || showOriginal ?
      <p>Klijent nabavlja pločice. Odvoz šute nije naveden.</p> :
      <p>{materials && "Nabavu pločica preuzima izvođač. "}{removal && "Dodani su utovar i odvoz šute."}</p>}
    </div>
    {changes>0 && <div className={styles.controls}>
     <button type="button" aria-controls="pro-document" onClick={()=>setShowOriginal(!showOriginal)}>
      {showOriginal ? "Vidi novu verziju" : "Usporedi s prvom verzijom"}
     </button>
     <button type="button" onClick={reset}>Kreni ispočetka</button>
    </div>}
   </div>
  </section>
 );
}
