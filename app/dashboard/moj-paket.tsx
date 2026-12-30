"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {planCatalog,formatPlanPrice,resolveEntitlement,plannedFeatures,type EntitlementStatus} from "@/lib/plan-catalog-data";
import {createClient} from "@/lib/supabase/client";

type Role="client"|"contractor";
type Status="checking"|EntitlementStatus;

export default function MojPaket({role,userId}:{role:Role;userId:string}){
 const [usage,setUsage]=useState<{used:number;cap:number}|null>(null);
 const [status,setStatus]=useState<Status>("checking");
 const contractor=role==="contractor";
 const plans=planCatalog[role];
 useEffect(()=>{
  setStatus("checking");setUsage(null);
  let active=true;
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>{controller.abort();if(active)setStatus("unverified");},3500);
  const read=async()=>{
   try{
    const {data,error}=await createClient().from(contractor?"contractor_subscriptions":"client_subscriptions")
      .select("plan,status,current_period_end").eq(contractor?"contractor_id":"client_id",userId).abortSignal(controller.signal).maybeSingle();
    if(active&&!controller.signal.aborted)setStatus(error?"unverified":resolveEntitlement(role,data));
    const {data:count,error:countError}=await createClient().rpc("my_plan_usage").abortSignal(controller.signal);
    if(active&&!controller.signal.aborted&&!countError&&count?.role===role&&Number.isInteger(count.used)&&count.used>=0&&Number.isInteger(count.cap)&&count.cap>0)setUsage({used:count.used,cap:count.cap});
   }catch{if(active&&!controller.signal.aborted)setStatus("unverified");}finally{window.clearTimeout(timeout);}
  };
  void read();
  return()=>{active=false;window.clearTimeout(timeout);controller.abort();};
 },[contractor,role,userId]);

 return <section className="panel" aria-labelledby="dashboard-package" style={{marginBottom:16}}>
  <p className="eyebrow">{contractor?"ZA IZVOĐAČE":"ZA KLIJENTE"}</p>
  <h2 id="dashboard-package">Moj paket</h2>
  {<p role="status">{status==="checking"?"Provjeravamo paket na tvom računu…":status==="free"?<strong>Trenutni paket: Besplatno</strong>:status==="active"?<><strong>Trenutni paket: {plans.paid.name}</strong> · potvrđen zapis; kupnja još nije dostupna.</>:"Ne možemo potvrditi koji je paket na tvom računu."}</p>}
  <p><strong>Dostupno bez pretplate</strong>{contractor?": javni profil, upiti, jedna nova ponuda mjesečno i poruke.":": planiranje projekta, upiti, pregled ponuda i praćenje radova."}</p>
  <p className="muted">{contractor?"Limit se obnavlja prvog dana u mjesecu po hrvatskom vremenu. Izmjene poslane ponude ne troše novu ponudu.":"Nacrti se broje u aktivne projekte. Dovršeni i otkazani projekti ne troše kvotu."} Postojeći podaci ostaju dostupni.</p>
  {(status==="free"||status==="active")&&!usage&&<p className="muted">Broj preostalih mjesta zasad nije potvrđen.</p>}
  {usage&&(status==="free"||status==="active")&&<div className="notice" style={{display:"block"}} role="status"><strong>{usage.used} / {usage.cap} {contractor?"novih ponuda ovaj mjesec":"aktivnih projekata"}</strong><p style={{margin:"4px 0 0"}}>{usage.used>=usage.cap?(contractor?"Mjesečni limit je dosegnut. Poslane ponude ostaju dostupne.":"Limit je dosegnut. Postojeći projekti ostaju dostupni; dovrši projekt prije dodavanja novoga."):`Preostalo: ${usage.cap-usage.used}.`}</p></div>}
  <details>
   <summary style={{cursor:"pointer",padding:"12px 0",fontWeight:650}}>{contractor?"Što donosi Pro?":"Što je planirano za Premium?"}</summary>
   <p><strong>{formatPlanPrice(plans.paid.monthlyCents)} mjesečno</strong> ili {formatPlanPrice(plans.paid.annualCents)} godišnje · planirane cijene</p>
   <ul>{plannedFeatures[role].map(feature=><li key={feature}>{feature}</li>)}</ul>
   <p>{contractor?"Radionica za sastavljanje i ispis ponuda te privatni predlošci za ponovnu upotrebu stavki.":"Detaljniji kalkulator po fazama i izvoz procjene te planiranje renovacije uz spremljenu inspiraciju."}</p>
   <p className="muted">{contractor?"Pro za izvođače · Uskoro dostupno. Kupnja još nije dostupna.":"Premium za klijente · Uskoro dostupno. Kupnja nije dostupna."}</p>
   {!contractor&&<p className="muted">AI plan renovacije trenutačno nije dostupan na korisničkim računima.</p>}
  </details>
  <Link className="btn light" href={contractor?"/pretplata":"/pretplata?audience=client"}>{contractor?"Prikaži pakete za izvođače":"Pogledaj dostupno za klijente"}</Link>
 </section>;
}
