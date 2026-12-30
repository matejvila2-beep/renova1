"use client";

import {useState} from "react";
import styles from "./pro-example.module.css";

export default function ProExample() {
 const [materials,setMaterials] = useState(false);
 const [removal,setRemoval] = useState(false);
 const [showOriginal,setShowOriginal] = useState(false);
 const changes = Number(materials) + Number(removal);
 const revised = changes > 0 && !showOriginal;
 const version = revised ? "02" : "01";
 const updateKey = `${version}-${materials}-${removal}`;

 function reset() {
  setMaterials(false);
  setRemoval(false);
  setShowOriginal(false);
 }

 return (
  <section className={styles.workbench} id="primjer-predloska" aria-labelledby="example-title" tabIndex={-1}>
   <div className={styles.editor}>
    <p className={styles.overline}>Contractor Pro · Uskoro dostupno</p>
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
     <span>Verzija <span key={version} className={changes ? "revision-number" : undefined}>{version}</span></span>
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
     <strong key={updateKey} className={changes ? "revision-state" : undefined}>{changes === 0 ? "Početni dogovor" : showOriginal ? "Prva verzija" : "Promjene za klijenta"}</strong>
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
   <style jsx>{`
    .revision-number{display:inline-block;font-variant-numeric:tabular-nums}
    @media(prefers-reduced-motion:no-preference){
     .revision-number{animation:version-in .2s cubic-bezier(.2,.8,.25,1) both}
     .revision-state{display:inline-block;animation:state-in .18s ease-out both}
     @keyframes version-in{from{transform:translateY(4px) scale(.93);opacity:.65}to{transform:none;opacity:1}}
     @keyframes state-in{from{transform:translateY(3px);opacity:.72}to{transform:none;opacity:1}}
    }
    @media print{.revision-number,.revision-state{animation:none!important}}
   `}</style>
  </section>
 );
}
