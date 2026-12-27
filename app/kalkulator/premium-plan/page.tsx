"use client";
import Link from "next/link";
import {useState,useRef,useEffect} from "react";
import {createClient} from "@/lib/supabase/client";
import {readTestCheckoutReturn} from "@/lib/renova-test-checkout-return";
import {bathroomPlanScopes,type BathroomPlanScope,type PremiumBathroomPlan} from "@/lib/client-premium-bathroom";
const eur=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const sandboxPortal=process.env.NEXT_PUBLIC_RENOVA_PACKAGE_PREVIEW==="true"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://llpmfoudzefuxzowfaps.supabase.co";

export default function BathroomPremiumPlan(){
 const [budget,setBudget]=useState("");
 const [scope,setScope]=useState<BathroomPlanScope>("full");
 const [plan,setPlan]=useState<PremiumBathroomPlan|null>(null);
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 const checkoutAttempted=useRef(false);
 async function billing(action:"checkout"|"confirm-payment",sessionId?:string){
  if(!sandboxPortal||pending.current)return;
  pending.current=true;setBusy(true);setNotice("");
  try{
   const {data:{session}}=await createClient().auth.getSession();
   if(!session){setNotice("Prijavi se kao klijent za testnu naplatu.");return;}
   const response=await fetch("/api/client-premium/"+action,{method:"POST",cache:"no-store",
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
    body:JSON.stringify(sessionId?{sessionId}:{})});
   const data=await response.json().catch(()=>null);
   if(!response.ok){setNotice(data?.message||"Testnu uplatu nije moguće provjeriti.");return;}
   if(action==="checkout"){
    const url=new URL(data?.url||"");
    if(url.origin!=="https://checkout.stripe.com")throw new Error("Unverified checkout");
    window.location.assign(url.href);
   }else{
    setNotice(data?.message||"Testna uplata je provjerena.");
    history.replaceState(history.state,"",window.location.pathname);
   }
  }catch{setNotice("Testna naplata trenutačno nije dostupna.");}
  finally{pending.current=false;setBusy(false);}
 }
 useEffect(()=>{
  if(!sandboxPortal||checkoutAttempted.current)return;
  const returned=readTestCheckoutReturn(window.location.search);
  if(returned.kind==="none")return;
  checkoutAttempted.current=true;
  if(returned.kind==="confirm"){void billing("confirm-payment",returned.id);return;}
  setNotice(returned.kind==="cancel"?"Vratio/la si se iz testnog Checkouta bez stvarne naplate.":"Povratak iz testnog Checkouta nije potvrđen. Premium nije uključen ovom provjerom.");
  history.replaceState(history.state,"",window.location.pathname);
  // The return only needs to be verified once per page visit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 async function requestPlan(format:"plan"|"csv"){
  if(!sandboxPortal||pending.current)return;
  pending.current=true;setBusy(true);setNotice("");
  if(format==="plan")setPlan(null);
  try{
   const {data:{session}}=await createClient().auth.getSession();
   if(!session){setPlan(null);setNotice("Prijavi se da provjeriš Premium pristup. Osnovni kalkulator ne traži prijavu.");return;}
   const response=await fetch("/api/client-premium/bathroom-plan",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({budget,format,scope})});
   if(!response.ok){setPlan(null);const error=await response.json().catch(()=>null);setNotice(error?.message||"Plan trenutno nije dostupan.");return;}
   if(format==="csv"){
    const url=URL.createObjectURL(await response.blob());
    const link=document.createElement("a");link.href=url;link.download="renova-plan-kupaonice.csv";link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    setNotice("Plan je spreman za preuzimanje.");
   }else{const data=await response.json();setPlan(data.plan);setNotice("Plan je izrađen.");}
  }catch{setPlan(null);setNotice("Plan nije dostupan. Pokušaj ponovno.");}
  finally{pending.current=false;setBusy(false);}
 }
 if(!sandboxPortal)return <main className="page"><div className="wrap">
  <nav className="nav"><Link href="/kalkulator">← Besplatni kalkulator</Link></nav>
  <header className="pagehead"><p className="eyebrow">RENOVA PREMIUM · U PRIPREMI</p><h1>Plan za renovaciju kupaonice</h1><p>Premium još nije u prodaji. Pogledaj kako bi izgledali plan po fazama i provjera ponuda, bez prijave i naplate.</p></header>
  <section className="panel"><Link className="btn lime" href="/premium-projekt-proba">Vidi ogledni Premium projekt</Link></section>
 </div></main>;
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link href="/kalkulator">← Besplatni kalkulator</Link></nav>
  <header className="pagehead"><p className="eyebrow">RENOVA PREMIUM · U PRIPREMI</p><h1>Plan za renovaciju kupaonice</h1><p>Raspodijeli svoj budžet po fazama. Dobit ćeš popis materijala i mjera za provjeru te CSV za Excel. Ovo nije ponuda izvođača ni procjena tržišne cijene.</p></header>
  <section className="panel"><form onSubmit={e=>{e.preventDefault();void requestPlan("plan");}}>
   <label htmlFor="premium-scope">Što obnavljaš?</label>
   <select id="premium-scope" disabled={busy} value={scope} onChange={e=>{setScope(e.target.value as BathroomPlanScope);setPlan(null);setNotice("");}}>
    {Object.entries(bathroomPlanScopes).map(([id,label])=><option key={id} value={id}>{label}</option>)}
   </select>
   <label htmlFor="premium-budget">Tvoj okvirni ukupni budžet (€)</label>
   <div style={{display:"flex",flexWrap:"wrap",gap:10,margin:"8px 0"}}>
    <input id="premium-budget" value={budget} inputMode="decimal" placeholder="npr. 3500" maxLength={10} required disabled={busy} onChange={e=>{setBudget(e.target.value);setPlan(null);setNotice("");}}/>
    <button className="btn lime" type="submit" disabled={busy}>{busy?"Provjeravam…":"Izradi detaljan plan"}</button>
   </div>
   <p role="status">{notice}</p>
   <Link href="/prijava?next=%2Fkalkulator%2Fpremium-plan">Prijavi se</Link>
  </form></section>
  <section className="panel" style={{marginTop:16}}>
   <h2>Probna naplata</h2>
   <p>Samo Stripe sandbox. Ne plaćaš stvarnim novcem i ovo nije prodajna cijena.</p>
   <button type="button" className="btn light" disabled={busy} onClick={()=>void billing("checkout")}>Pokreni testni Checkout</button>
  </section>
  {plan&&<section aria-label="Plan po fazama" className="panel" style={{marginTop:16}}>
   <h2>Plan po fazama · {eur.format(plan.cents/100)}</h2>
   <ul style={{paddingLeft:20}}>{plan.items.map(r=><li key={r.phase} style={{marginBottom:14}}>
    <strong>{r.phase}: {eur.format(r.amountCents/100)}</strong><br/>Materijali: {r.materials}<br/>Provjera: {r.measure}
   </li>)}</ul>
   <button className="btn light" type="button" disabled={busy} onClick={()=>void requestPlan("csv")}>Preuzmi CSV</button>
  </section>}
 </div></main>;
}
