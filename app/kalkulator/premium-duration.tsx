"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import styles from "./planning.module.css";

type Status="checking"|"guest"|"locked"|"ready"|"unavailable";
type Line={label:string;unit:string|null;quantity:number|null;minEur:number|null;maxEur:number|null;sourceUrl:string|null;sourceRegion:string|null;observedOn:string|null;sourceScope:string|null};
type Phase={id:string;title:string;scope:string;checks:string[];wait:string|null;requiresQuote:boolean;lines:Line[]};
type Report={status:"ready";preset:string;areaM2:number;referenceRegion:string;phases:Phase[];totals:{minEur:number|null;maxEur:number|null;hasUnpriced:boolean};notice:string};
const endpoint="/api/calculator/premium";
const checkoutEndpoint=endpoint+"/checkout";
const euros=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const supported=new Set(["bath-standard","bath-complex","tile-ready"]);
function currentArea(area:string){
 const clean=area.trim().replace(",",".");
 if(!/^[456](?:\.\d{1,2})?$/.test(clean))return null;
 const n=Number(clean);return n>=4&&n<=6?n:null;
}
export default function PremiumDuration({preset,area,unknowns}:{preset:string;area:string;unknowns:boolean}){
 const [status,setStatus]=useState<Status>("checking");
 const [data,setData]=useState<{key:string;report:Report}|null>(null);
 const [busy,setBusy]=useState<"report"|"csv"|null>(null);
 const [feedback,setFeedback]=useState("");
 const [offer,setOffer]=useState<{amountMinor:number;accessDays:number}|null>(null);
 const [checkoutBusy,setCheckoutBusy]=useState(false);
 const [checkoutNotice,setCheckoutNotice]=useState("");
 const [refresh,setRefresh]=useState(0);
 const runningCheckout=useRef(false);
 const request=useRef<AbortController|null>(null);
 const amount=currentArea(area);
 const selection=preset+":"+area+":"+unknowns;
 const hasValidScope=supported.has(preset)&&amount!==null&&!unknowns;
 const report=data?.key===selection?data.report:null;
 useEffect(()=>{
  const controller=new AbortController();
  fetch(endpoint,{cache:"no-store",credentials:"same-origin",signal:controller.signal})
   .then(async response=>{
    if(!response.ok)throw Error();
    const found=(await response.json()).status;
    if(!controller.signal.aborted)setStatus(["guest","locked","ready","unavailable"].includes(found)?found:"unavailable");
   }).catch(()=>{if(!controller.signal.aborted)setStatus("unavailable");});
  return ()=>controller.abort();
 },[refresh]);
 useEffect(()=>{
  if(status!=="locked")return;
  const controller=new AbortController();
  fetch(checkoutEndpoint,{cache:"no-store",credentials:"same-origin",signal:controller.signal})
   .then(async r=>{if(!r.ok)return;const data=await r.json();const o=data.offer;
    if(!controller.signal.aborted&&data.status==="test"&&o?.currency==="EUR"&&Number.isInteger(o.amountMinor)&&o.amountMinor>0&&o.accessDays===30)
     setOffer({amountMinor:o.amountMinor,accessDays:o.accessDays});
   }).catch(()=>{});
  return ()=>controller.abort();
 },[status,refresh]);
 async function startTestCheckout(){
  if(status!=="locked"||!offer||runningCheckout.current)return;
  runningCheckout.current=true;setCheckoutBusy(true);setCheckoutNotice("");
  try{
   const response=await fetch(checkoutEndpoint,{method:"POST",cache:"no-store",credentials:"same-origin"});
   const data=await response.json();
   if(data.status==="ready"){recheckCheckout();return;}
   if(data.status==="pending"){setCheckoutNotice("Naplata još nije potvrđena. Ako si završio test, provjeri status prije novog pokušaja.");return;}
   if(!response.ok||data.status!=="test"||typeof data.url!=="string")throw Error();
   const target=new URL(data.url);
   if(target.origin!=="https://checkout.stripe.com"||!target.pathname.startsWith("/c/pay/cs_test_"))throw Error();
   window.location.assign(target.href);
  }catch{setCheckoutNotice("Probnu naplatu trenutačno nije moguće otvoriti.");}
  finally{runningCheckout.current=false;setCheckoutBusy(false);}
 }
 function recheckCheckout(){setOffer(null);setCheckoutNotice("");setStatus("checking");setRefresh(n=>n+1);}
 useEffect(()=>{
  request.current?.abort();request.current=null;setData(null);setBusy(null);setFeedback("");
  return ()=>request.current?.abort();
 },[selection]);
 async function calculate(format:"json"|"csv"){
  if(status!=="ready"||!hasValidScope||amount===null||request.current||(format==="csv"&&!report))return;
  const controller=new AbortController();request.current=controller;
  setBusy(format==="json"?"report":"csv");setFeedback("");
  try{
   const response=await fetch(endpoint,{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({preset,areaM2:amount,format}),signal:controller.signal});
   if(!response.ok){
    if(controller.signal.aborted)return;
    if(response.status===401||response.status===403||response.status===503){setStatus(response.status===401?"guest":response.status===403?"locked":"unavailable");setData(null);}
    setFeedback(response.status===400?"Provjeri površinu i odabrani scenarij.":"Detaljni plan trenutačno se ne može učitati.");
    return;
   }
   if(format==="csv"){
    if(!response.headers.get("content-type")?.startsWith("text/csv"))throw Error();
    const doc=await response.blob();
    if(controller.signal.aborted)return;
    const url=URL.createObjectURL(doc);
    const link=document.createElement("a");link.href=url;link.download="renova-napredni-troskovnik.csv";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
   }else{
    const found=await response.json() as Report;
    if(found.status!=="ready"||found.preset!==preset||found.areaM2!==amount||!Array.isArray(found.phases))throw Error();
    if(!controller.signal.aborted)setData({key:selection,report:found});
   }
  }catch{if(!controller.signal.aborted)setFeedback("Detaljni plan nije učitan. Pokušaj ponovno.");}
  finally{if(request.current===controller){request.current=null;setBusy(null);}}
 }
 return <>
  <p className={styles.availability} role="status">{status==="checking"?"Provjeravam dostupnost detaljnog plana…":
   status==="ready"?"Detaljni plan dostupan je ovom testnom računu.":
   status==="guest"?"Prijavi se za provjeru pristupa. Kupnja još nije dostupna.":
   status==="locked"?offer?"Dostupna je probna naplata. Ne upisuj podatke prave kartice.":"Ovaj račun nema pristup probnom detaljnom planu. Kupnja još nije dostupna.":
   "Napredni kalkulator je u pripremi. Kupnja još nije dostupna."}</p>
  {status==="guest"&&<Link className="btn light" href="/prijava?next=%2Fkalkulator">Prijavi se za provjeru</Link>}
  {status==="locked"&&offer&&<div>
   <p>{euros.format(offer.amountMinor/100)} u Stripeovu testu za {offer.accessDays} dana pristupa. Prava naplata neće se provesti.</p>
   <button type="button" className="btn" disabled={checkoutBusy} onClick={()=>void startTestCheckout()}>{checkoutBusy?"Otvaram Stripe…":"Otvori probnu naplatu"}</button>{" "}
   <button type="button" className="btn light" disabled={checkoutBusy} onClick={recheckCheckout}>Provjeri status pristupa</button>
   {checkoutNotice&&<p role="status">{checkoutNotice}</p>}
  </div>}
  {status==="ready"&&<><button type="button" className="btn" disabled={!hasValidScope||!!busy} onClick={()=>void calculate("json")}>{busy==="report"?"Učitavam detaljni plan…":"Prikaži detaljni plan"}</button>
   {!hasValidScope&&<p>Detalj je predviđen za kupaonicu od 4 do 6 m² tlocrta, bez neriješene vlage ili problema s podlogom. Ne upisuj površinu zidova.</p>}
  </>}
  <p className={styles.premiumFree}>Osnovni kalkulator i ispis ostaju besplatni.</p>
  {feedback&&<p role="alert">{feedback}</p>}
  {status==="ready"&&report&&<section aria-label="Detaljni plan radova" className={styles.privateReport}>
   <div className={styles.privateReportHeader}><h4>Detaljni plan · {report.areaM2.toLocaleString("hr-HR")} m² poda</h4>
    <button type="button" className="light" disabled={!!busy} onClick={()=>void calculate("csv")}>{busy==="csv"?"Pripremam CSV…":"Preuzmi CSV"}</button></div>
   <p>{report.notice}</p>
   <p><strong>{report.totals.minEur===null?"Nema izračunljivih stavki iz izvora za odabrani opseg.":"Dokumentirani donji međuzbroj: "+euros.format(report.totals.minEur)+". "}{report.totals.hasUnpriced?"Ukupna cijena nije poznata.":""}</strong></p>
   {report.phases.map(phase=><article key={phase.id} className={styles.privatePhase}><h5>{phase.title}</h5><p>{phase.scope}</p>
    {phase.wait&&<p><strong>Preduvjet / čekanje:</strong> {phase.wait}</p>}
    <ul>{phase.lines.map(line=><li key={line.label}><strong>{line.label}</strong>{line.quantity!==null&&line.unit?" · "+line.quantity.toLocaleString("hr-HR")+" "+line.unit:""}
     <div>{line.minEur===null?"Potrebna ponuda":line.maxEur===null?"Od "+euros.format(line.minEur)+" · nema gornje granice":euros.format(line.minEur)+" – "+euros.format(line.maxEur)}</div>
     {line.sourceUrl&&<a href={line.sourceUrl} target="_blank" rel="noreferrer">Objavljeni izvor · {line.sourceRegion}{line.observedOn?" · "+line.observedOn:""}</a>}{line.sourceScope&&<div>{line.sourceScope}</div>}</li>)}</ul>
    <h6>Provjeri prije prihvaćanja ponude</h6><ul>{phase.checks.map(check=><li key={check}>{check}</li>)}</ul>
   </article>)}
  </section>}
 </>;
}
