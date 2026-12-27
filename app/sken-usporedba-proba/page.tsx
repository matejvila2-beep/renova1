"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {scanQuotePdf,type ScanPage} from "@/lib/bathroom-pdf-ocr-preview";
import {scanReviewSources,suggestScanReview,verifyReviewedScan,scanCompareFields,decideReviewedScans,reviewedScanReport,fullScanScope,type ReviewState,type ScanScopeItem} from "@/lib/bathroom-scan-comparison";
import {toCents} from "@/lib/osijek-quote-compare";
import styles from "../odluka-proba/report.module.css";
import actions from "../provjera-ponude-proba/review.module.css";
import compare from "./pair.module.css";
type Side="A"|"B";
const money=(n:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(n/100);
const mock={
 A:["480,00","180,00","1.020,00","470,00","1.730,00","980,00","4.860,00"],
 B:["480,00","180,00","1.020,00","470,00","1.430,00","880,00","4.460,00"],
};
function picture(side:Side,scope:readonly ScanScopeItem[],incomplete=false):Promise<Blob>{
 const c=document.createElement("canvas");c.width=1250;c.height=760;
 const x=c.getContext("2d");if(!x)return Promise.reject(new Error("Nema podrške za sliku"));
 x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.fillStyle="#151515";x.font="36px sans-serif";
 const names=["Demontaža","Odvoz šute","Vodovod","Hidroizolacija","Pločice","Montaža sanitarija","UKUPNO S PDV-om"];
 x.fillText("TEST PONUDA "+side,35,60);
 const lines=fullScanScope.flatMap((id,i)=>scope.includes(id)?[{name:names[i],amount:mock[side][i],excluded:incomplete&&id==="haul"}]:[]);
 const total=lines.reduce((n,x)=>n+(toCents(x.amount.replace(/\./g,""))??0),0);
 const totalText=new Intl.NumberFormat("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2}).format(total/100);
 lines.forEach((line,i)=>x.fillText(line.excluded?"Odvoz šute nije uključen.":line.name+": "+line.amount+" EUR",35,140+i*76));
 x.fillText("UKUPNO S PDV-om: "+totalText+" EUR",35,140+lines.length*76);
 return new Promise((ok,no)=>c.toBlob(blob=>blob?ok(blob):no(new Error("Ne mogu stvoriti sliku")),"image/png"));
}
function Pane({side,scope,onState}:{side:Side;scope:readonly ScanScopeItem[];onState:(side:Side,total:number|null)=>void}){
 const [pages,setPages]=useState<ScanPage[]>([]);
 const [review,setReview]=useState<ReviewState>({});
 const [gross,setGross]=useState(false);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState("");
 const [askRemove,setAskRemove]=useState(false);
 const running=useRef<AbortController|null>(null);
 const mounted=useRef(true);
 const currentScope=useRef(scope);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;running.current?.abort();};},[]);
 useEffect(()=>()=>{pages.forEach(p=>URL.revokeObjectURL(p.url));},[pages]);
 const sources=scanReviewSources(pages);
 const checked=verifyReviewedScan(sources,review,gross,scope);
 const fields=scanCompareFields.filter(item=>item.id==="total"||scope.some(id=>id===item.id));
 useEffect(()=>{
  currentScope.current=scope;
  setReview(current=>Object.fromEntries(Object.entries(current).map(([id,line])=>[id,{...line,checked:false}])));
  setGross(false);
 },[scope]);
 function update(next:ReviewState,vat=gross){setReview(next);setGross(vat);onState(side,verifyReviewedScan(sources,next,vat,scope).total);}
 function clearScan(){
  if(running.current)return;
  setPages([]);setReview({});setGross(false);setAskRemove(false);
  onState(side,null);setStatus("Sken ponude "+side+" i potvrde uklonjeni su iz ove probe.");
 }
 async function load(get:()=>Promise<Blob>){
  if(running.current)return;
  const controller=new AbortController();running.current=controller;setBusy(true);setAskRemove(false);onState(side,null);setStatus("Pripremam lokalno čitanje…");
  try{
   const next=await scanQuotePdf(await get(),text=>{if(mounted.current)setStatus(text);},controller.signal);
   if(!mounted.current){next.forEach(p=>URL.revokeObjectURL(p.url));return;}
   const newSources=scanReviewSources(next);
   setPages(next);setReview(suggestScanReview(next,newSources));setGross(false);onState(side,null);
   setStatus("Provjeri izvornu sliku i potvrdi ili ispravi svaku stavku.");
  }catch{if(mounted.current){onState(side,currentScope.current===scope?checked.total:null);setStatus("Novo čitanje nije završeno. Prethodna provjera nije promijenjena.");}}
  finally{running.current=null;if(mounted.current)setBusy(false);}
 }
 return <section className={styles.panel+" "+compare.card} aria-label={"Sken ponude "+side}>
  <h2>Ponuda {side}</h2><label htmlFor={"scan-pair-"+side}>Odaberi lokalni sken ponude {side}</label>
  <input id={"scan-pair-"+side} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/jpeg,image/png" disabled={busy} style={{width:"100%",maxWidth:"100%",minWidth:0,boxSizing:"border-box"}} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void load(async()=>f);}}/>
  <div className={styles.selector}><button type="button" disabled={busy} onClick={()=>void load(()=>picture(side,scope))}>Učitaj ogledni sken {side}</button>
   {side==="B"&&scope.includes("haul")&&<button type="button" disabled={busy} onClick={()=>void load(()=>picture(side,scope,true))}>Probaj B bez odvoza</button>}
   {busy&&<button type="button" onClick={()=>running.current?.abort()}>Prekini čitanje ponude {side}</button>}
   {pages.length>0&&!askRemove&&<button type="button" disabled={busy} onClick={()=>setAskRemove(true)}>Ukloni sken ponude {side}</button>}</div>
  {askRemove&&<div role="group" aria-label={"Potvrda uklanjanja ponude "+side}><p>Uklonit će se samo ovaj sken i njegove potvrde. Druga ponuda ostaje.</p><div className={styles.selector}><button type="button" onClick={clearScan}>Ukloni sken i potvrde {side}</button><button type="button" onClick={()=>setAskRemove(false)}>Zadrži sken {side}</button></div></div>}
  {status&&<p role="status">{status}</p>}
  {pages.length>0&&<>
   <details><summary>Prikaži izvorne stranice ponude {side}</summary>{pages.map(p=><img key={p.url} src={p.url} alt={"Snimka stranice "+p.number+" ponude "+side} style={{width:"100%",height:"auto"}}/>)}</details>
   <details open><summary>Pregled stavki · {side}</summary>
    <p>Potvrđenih redaka: {checked.confirmed} od {fields.length}.</p>
    {fields.map(({id,label})=>{
     const row=review[id]??{source:"",amount:"",checked:false};
     const entry=sources.find(x=>x.key===row.source);
     const apply=(value:typeof row)=>update({...review,[id]:value});
     return <fieldset key={id} className={actions.fieldset} disabled={busy}>
      <legend>{label}</legend>
      <label htmlFor={side+"-source-"+id}>Izvor: {label}</label>
      <select style={{textOverflow:"ellipsis"}} id={side+"-source-"+id} value={row.source} onChange={e=>{const found=sources.find(s=>s.key===e.target.value);apply({source:found?.key??"",amount:found?.suggest??"",checked:false});}}>
       <option value="">Odaberi redak ili ostavi nerazjašnjeno</option>{sources.map(s=><option key={s.key} value={s.key}>Str. {s.page}: {s.quote}</option>)}
      </select>
      {entry&&<p style={{overflowWrap:"anywhere"}}>Str. {entry.page}: {entry.quote}</p>}
      <label htmlFor={side+"-amount-"+id}>Iznos u EUR: {label}</label>
      <input id={side+"-amount-"+id} style={{maxWidth:"100%",boxSizing:"border-box"}} value={row.amount} inputMode="decimal" maxLength={10} onChange={e=>apply({...row,amount:e.target.value,checked:false})}/>
      <label><input type="checkbox" checked={row.checked} disabled={!entry||toCents(row.amount)===null} onChange={e=>apply({...row,checked:e.target.checked})}/> Potvrdi prema slici</label>
     </fieldset>;
    })}
    <label><input type="checkbox" checked={gross} disabled={busy} onChange={e=>update(review,e.target.checked)}/> Potvrđujem da su iznosi konačni i s uključenim PDV-om.</label>
    {checked.mismatch&&<p role="status"><strong>Zbroj stavki {money(checked.mismatch.subtotal)} nije jednak ukupnom iznosu {money(checked.mismatch.total)}.</strong> Razlika {money(checked.mismatch.difference)} znači da trebaš ponovno provjeriti iznose uz sliku.</p>}
    {checked.total!==null&&<p><a href="#rezultat-pregleda">Otvori rezultat usporedbe ↑</a></p>}
    {checked.blockers.length>0&&<ul>{checked.blockers.map(x=><li key={x}>{x}</li>)}</ul>}
   </details>
  </>}
 </section>
}
export default function SignedScanComparison(){
 const [totals,setTotals]=useState<Record<Side,number|null>>({A:null,B:null});
 const [same,confirmSame]=useState(false);
 const [scope,setScope]=useState<ScanScopeItem[]>(fullScanScope);
 function toggleScope(id:ScanScopeItem){
  setTotals({A:null,B:null});confirmSame(false);
  setScope(prev=>prev.includes(id)?prev.length>1?prev.filter(x=>x!==id):prev:fullScanScope.filter(x=>x===id||prev.includes(x)));
 }
 const result=decideReviewedScans(totals.A,totals.B,same);
 function exportReport(){
  const report=reviewedScanReport(totals.A,totals.B,same,scope);if(report===null)return;
  const url=URL.createObjectURL(new Blob([report],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="RENOVA-sazetak-usporedbe.txt";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 function update(side:Side,total:number|null){setTotals(old=>({...old,[side]:total}));confirmSame(false);}
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · PROBA</small><h1>Usporedi dva pregledana skena.</h1><p>Skenovi ostaju u pregledniku. Ovdje se mogu usporediti samo potpune, ručno provjerene ponude za isti posao.</p></header>
  <section className={styles.panel+" "+compare.result} id="rezultat-pregleda" aria-live="polite">
   <small>Potpuno provjereno ponuda: {[totals.A,totals.B].filter(x=>x!==null).length} od 2</small>
   <h2>{result?result.cheaper?"Ponuda "+result.cheaper+" niža je za "+money(result.difference):"Navedeni iznosi su jednaki":"Razlika još nije izračunata"}</h2>
   <label><input type="checkbox" checked={same} disabled={totals.A===null||totals.B===null} onChange={e=>confirmSame(e.target.checked)}/> Potvrđujem isti opseg, količine i materijale u obje ponude.</label>
   {result&&<div className={styles.selector}><button type="button" onClick={exportReport}>Preuzmi sažetak usporedbe</button></div>}
  </section>
  <details className={styles.panel}><summary>Prilagodi opseg usporedbe</summary><p>Označi radove koje obje ponude trebaju pokriti. Ako naknadno promijeniš opseg, potvrde se poništavaju, a skenovi ostaju otvoreni. Za djelomičnu obnovu probaj odabrati samo one stavke koje želiš provjeriti.</p>
  {scanCompareFields.filter(x=>x.id!=="total").map(x=><p key={x.id}><label><input type="checkbox" checked={scope.some(id=>id===x.id)} disabled={scope.length===1&&scope.some(id=>id===x.id)} onChange={()=>toggleScope(x.id as ScanScopeItem)}/> {x.label}</label></p>)}</details>
  <p className={compare.jumps}><a href="#sken-ponuda-A">Prijeđi na ponudu A ↓</a><a href="#sken-ponuda-B">Prijeđi na ponudu B ↓</a></p>
  <div className={compare.panes}><div id="sken-ponuda-A"><Pane side="A" scope={scope} onState={update}/></div><div id="sken-ponuda-B"><Pane side="B" scope={scope} onState={update}/></div></div>
  <footer><Link href="/dvije-ponude-proba">Umjesto skena učitaj dva PDF-a s tekstom →</Link></footer>
 </main>
}
