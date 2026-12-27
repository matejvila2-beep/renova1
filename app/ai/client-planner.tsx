"use client";
import {useEffect,useState} from "react";
type Result={mode:"fixture"|"gateway";estimate:{phases:{title:string;lines:{label:string;minEur:number|null;maxEur:number|null;sourceUrl:string|null;sourceScope:string|null;quantity:number|null;unit:string|null;observedOn:string|null}[]}[]};planning:{remaining:{id:string;label:string}[];questions:string[]}};
const endpoint="/api/ai/client-plan";
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
export default function ClientPlanner(){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[result,setResult]=useState<Result|null>(null),[message,setMessage]=useState("");
 const [detailsKnown,setDetailsKnown]=useState(false);
 const [preset,setPreset]=useState("bath-standard"),[area,setArea]=useState("5"),[completed,setCompleted]=useState("0");
 const exterior=preset==="facade"||preset==="roof";
 useEffect(()=>{const abort=new AbortController();fetch(endpoint,{signal:abort.signal,cache:"no-store"}).then(r=>r.json()).then(b=>{if(!abort.signal.aborted)setReady(b.status==="ready");}).catch(()=>{});return()=>abort.abort();},[]);
 async function plan(){
  setResult(null);setBusy(true);setMessage("");
  try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(exterior?{exterior:preset,completed:Number(completed),detailsKnown}:{preset,areaM2:Number(area.replace(",",".")),completed:Number(completed)}),cache:"no-store"});
   if(r.status===401||r.status===403)setReady(false);
   if(!r.ok){setMessage("Probni plan nije dostupan ili unos nije valjan.");return;}
   const b=await r.json();if(b.status!=="ready"||!["fixture","gateway"].includes(b.mode))throw Error();
   setResult(b);
  }catch{setMessage("Probni plan nije dostupan.");}finally{setBusy(false);}
 }
 return <section className="card" aria-label="Probni AI planer"><h2>Probni planer kupaonice · Osijek</h2><p>Ovo je izolirana provjera za kupaonicu, fasadu i krov. Fasada i krov predlažu faze i pitanja, ne cijene.</p>
 {ready?<form onSubmit={e=>{e.preventDefault();if(!busy)void plan();}}><fieldset disabled={busy}>
 <label>Radovi <select value={preset} onChange={e=>{setPreset(e.target.value);setCompleted("0");setDetailsKnown(false);setResult(null);}}><option value="bath-standard">Isti raspored</option><option value="bath-complex">Promjena rasporeda</option><option value="tile-ready">Samo pločice na spremnoj podlozi</option><option value="facade">Fasada</option><option value="roof">Krov</option></select></label>{" "}
 {exterior?<label><input type="checkbox" checked={detailsKnown} onChange={e=>{setDetailsKnown(e.target.checked);setCompleted("0");setResult(null);}}/> Opseg i izmjera već potvrđeni</label>:<label>Površina poda (4–6 m²) <input inputMode="decimal" value={area} onChange={e=>{setArea(e.target.value);setResult(null);}} required pattern="[456]([,.][0-9]{1,2})?" /></label>}{" "}
 <label>Koliko je početnih koraka već gotovo <select value={completed} disabled={exterior&&!detailsKnown} onChange={e=>{setCompleted(e.target.value);setResult(null);}}>{Array.from({length:exterior?6:preset==="tile-ready"?4:7},(_,i)=><option key={i}>{i}</option>)}</select></label>
 <button type="submit" className="btn">Složi probni plan</button></fieldset></form>:<p>Probni pristup trenutačno nije dostupan ovom računu.</p>}
 <p role="status">{message}</p>
 {result&&<div><p>{result.mode==="fixture"?"Provjera uz lokalnu simulaciju.":"Savjet iz probne AI obrade."}</p><h3>Preostali koraci</h3><ol>{result.planning.remaining.map(x=><li key={x.id}>{x.label}</li>)}</ol><h3>Pitanja za izvođača</h3><ul>{result.planning.questions.map(q=><li key={q}>{q}</li>)}</ul>{result.estimate.phases.length>0&&<h3>Orijentacijske stavke, ne cijena cijelog projekta</h3>}
 {result.estimate.phases.map(p=><div key={p.title}><h4>{p.title}</h4><ul>{p.lines.map(l=><li key={l.label}>{l.label}{l.quantity!==null&&l.unit?" ("+l.quantity.toLocaleString("hr-HR")+" "+l.unit+")":""}: {l.minEur===null?"potrebna ponuda":l.maxEur===null?"od "+euro.format(l.minEur)+" · nema gornje granice":euro.format(l.minEur)+" – "+euro.format(l.maxEur)}{l.sourceUrl&&<> · <a href={l.sourceUrl} target="_blank" rel="noreferrer">Izvor</a>{l.observedOn&&" ("+l.observedOn+")"}{l.sourceScope&&" · "+l.sourceScope}</>}</li>)}</ul></div>)}</div>}
 </section>;
}
