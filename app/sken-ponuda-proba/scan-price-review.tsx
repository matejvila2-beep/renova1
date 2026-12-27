"use client";
import {useState} from "react";
import {reviewedScanCsv,scanAmountCandidates} from "@/lib/bathroom-scan-price-review";
import {toCents} from "@/lib/osijek-quote-compare";
import styles from "../odluka-proba/report.module.css";
import actions from "../provjera-ponude-proba/review.module.css";
type RowState={value:string;confirmed:boolean};
const empty:RowState={value:"",confirmed:false};
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
export default function ScanPriceReview({text,page}:{text:string;page:number}){
 const candidates=scanAmountCandidates(text);
 const [rows,setRows]=useState<Record<number,RowState>>({});
 if(!candidates.length)return <p>Nema jasno prepoznatih iznosa u EUR. Provjeri sliku ili učitaj čitljiviji PDF.</p>;
 const confirmed=candidates.flatMap(x=>{
  const amount=toCents(rows[x.index]?.value??"");
  return rows[x.index]?.confirmed&&amount!==null?[{index:x.index,source:x.source,cents:amount}]:[];
 });
 const verified=confirmed.length;
 function downloadVerified(){
  if(!verified)return;
  const url=URL.createObjectURL(new Blob([reviewedScanCsv(page,confirmed)],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url;a.download="RENOVA-potvrdeni-iznosi-str-"+page+".csv";a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 return <section aria-label={"Provjera iznosa sa stranice "+page}>
  <h3>Potvrdi iznose prema slici</h3>
  <p>Potvrda vrijedi samo za iznos na ovom retku, ne za uključeni opseg, PDV ili cijelu ponudu. Ništa se ne upisuje u usporedbu.</p>
  <p role="status">Potvrđeno {verified} od {candidates.length} prepoznatih iznosa.</p>
  <div className={styles.selector}><button type="button" disabled={!verified} onClick={downloadVerified}>Preuzmi potvrđene iznose · CSV</button></div>
  {candidates.map(x=>{
   const state=rows[x.index]??empty;
   const amount=toCents(state.value);
   const id="scan-"+page+"-"+x.index;
   const update=(value:string)=>setRows(old=>({...old,[x.index]:{value,confirmed:false}}));
   return <fieldset key={x.index} className={actions.fieldset}>
    <legend>Izvorni sken · redak {x.index+1}</legend>
    <p style={{overflowWrap:"anywhere"}}>{x.source}</p>
    <label htmlFor={id}>Iznos s izvornog retka {x.index+1} (€)</label>
    <input id={id} style={{width:"100%",maxWidth:280,boxSizing:"border-box"}} value={state.value} maxLength={10} inputMode="decimal" aria-invalid={state.value!==""&&amount===null} onChange={e=>update(e.target.value)}/>
    <div className={styles.selector}><button type="button" onClick={()=>update(x.suggestion)}>Preuzmi prepoznati iznos</button></div>
    <label><input type="checkbox" checked={state.confirmed} disabled={amount===null} onChange={e=>{const checked=e.target.checked;setRows(old=>({...old,[x.index]:{value:state.value,confirmed:checked&&amount!==null}}));}}/> Provjerio sam iznos prema slici</label>
    {state.confirmed&&amount!==null&&<p>Ručno potvrđeni iznos: {euro.format(amount/100)}</p>}
   </fieldset>;
  })}
 </section>
}
