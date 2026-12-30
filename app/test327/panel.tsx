"use client";
import {useEffect,useState} from "react";
import PlanCatalog from "./plan-catalog";
type Status={role:"client"|"contractor";plan:string;cap:number;used:number;state:string;lastTotal:number|null};
async function call(op:string,input:object={}){
 const r=await fetch("/api/test327",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op,...input}),cache:"no-store"});
 const d=await r.json();if(!r.ok)throw Error(d.error||"Potrebna je testna prijava.");return d;
}
export default function Panel(){
 const [a,set]=useState<Status|null>(null),[msg,say]=useState(""),[code,C]=useState(""),[busy,B]=useState(false);
 const [qty,Q]=useState("6.5"),[price,P]=useState("20");
 async function act(op:string){
  if(busy)return;B(true);say("");
  try{
   if(op==="pdf"){
    const d=await call("pdf");const mod=await import("@/lib/comparison-report-pdf");await mod.saveComparisonPdf(d);say("PDF je pripremljen za preuzimanje.");
   }else{
    const d=await call(op,op==="login"?{code}:op==="quote"?{quantity:Number(qty),price:Number(price),position:(a?.used||0)+1}:{});
    set(d);C("");if(op==="quote")say("Spremljena testna ponuda "+d.used+". Ukupno "+d.lastTotal+" €.");
   }
  } catch(e){say(e instanceof Error?e.message:"Nije dostupno.");}finally{B(false);}
 }
 useEffect(()=>{
  let stopped=false,seq=0;const timers:number[]=[];
  async function check(){if(document.hidden||busy)return;const id=++seq;try{const d=await call("status");if(!stopped&&id===seq){set(d);if(d.plan==="free")say("");}}catch{if(!stopped&&id===seq)set(null);}}
  if(!a)void check();if(!a&&location.search.includes("checkout=success"))for(const ms of [1500,3000,6000,10000,16000,25000])timers.push(window.setTimeout(check,ms));
  if(a?.state==="pending"&&location.search.includes("checkout=success"))for(const ms of [1000,3000,6000,15000,30000])timers.push(window.setTimeout(check,ms));
  const heartbeat=a?.plan&&a.plan!=="free"&&!busy?window.setInterval(check,8000):0;
  window.addEventListener("focus",check);document.addEventListener("visibilitychange",check);
  return()=>{stopped=true;window.clearInterval(heartbeat);timers.forEach(window.clearTimeout);window.removeEventListener("focus",check);document.removeEventListener("visibilitychange",check);};
 },[a?.plan,a?.state,busy]);
 return <main><section className="panel" style={{maxWidth:620,margin:"24px auto",padding:24}}>
 <strong>RENOVA · TESTNA APLIKACIJA</strong><p>Bez stvarne naplate. Svi podaci i ponude su probni.</p>
 {!a?<form onSubmit={e=>{e.preventDefault();void act("login")}}><label>Jednokratni kod za testni profil<input type="text" autoComplete="off" value={code} onChange={e=>C(e.target.value.trim())}/></label>
 <button disabled={busy||code.length!==32}>Prijavi se u test</button></form>:<>
 <h2>{a.role==="client"?"Klijent":"Izvođač"} · {a.plan.toUpperCase()}</h2>
 <p>{a.used>a.cap?"Sačuvano ponuda: "+a.used+". Mjesečni limit paketa Free je iskorišten.":(a.role==="client"?"Aktivni projekti":"Poslane ponude ovaj mjesec")+": "+a.used+" / "+a.cap}</p>
 {a.role==="client"?<><h3>Kupaonica u Osijeku</h3><p>Ponuda A · 5.000 € / Ponuda B · 4.800 €</p>
 <button disabled={busy||a.plan!=="premium"} onClick={()=>act("pdf")}>Preuzmi nalaz u PDF-u</button></>:<>
 <h3>Keramika · upit br. {Math.min(a.used+1,16)}</h3>
 <label>Površina (m²)<input value={qty} type="number" step=".01" onChange={e=>Q(e.target.value)}/></label>
 <label>Cijena s PDV-om (€ / m²)<input value={price} type="number" step=".01" onChange={e=>P(e.target.value)}/></label>
 <p>Ukupno: {(Number(qty)*Number(price)).toFixed(2)} €</p>
 <button disabled={busy||a.used>=a.cap} onClick={()=>act("quote")}>Pošalji testnu ponudu</button></>}
 <p><button disabled={busy} onClick={()=>act("status")}>Osvježi prikaz</button></p>
 </>}<p role="status">{msg}</p>
 </section>{a&&a.state==="pending"&&<PlanCatalog initialAudience={a.role} sandboxEnabled/>}</main>;
}
