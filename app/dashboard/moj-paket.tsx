"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {describeQuoteAllowance,readConsistentPreviewAllowance,resolveRenovaPackage,type QuoteAllowance,type RenovaPackageState,type RenovaRole} from "@/lib/renova-package-state";

type AccountView={subject:string; status:RenovaPackageState; quota:QuoteAllowance|null};
const previewBuild=process.env.NEXT_PUBLIC_RENOVA_PACKAGE_PREVIEW==="true" &&
 process.env.NEXT_PUBLIC_SUPABASE_URL==="https://llpmfoudzefuxzowfaps.supabase.co";
const resetDate=new Intl.DateTimeFormat("hr-HR",{timeZone:"Europe/Zagreb",dateStyle:"medium"});
export default function MojPaket({role,userId}:{role:RenovaRole;userId:string}){
 const subject=role+":"+userId;
 const [view,setView]=useState<AccountView>({subject,status:previewBuild?"checking":"not_ready",quota:null});
 const contractor=role==="contractor";
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(!previewBuild)return;
  if(!window.location.hostname.endsWith(".vercel.app")){setView({subject,status:"not_ready",quota:null});return;}
  let active=true;
  setView({subject,status:"checking",quota:null});
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>{if(active)setView({subject,status:"unverified",quota:null});controller.abort();},3500);
  const read=async()=>{
   try{
    const db=createClient();
    const [entitlement,allowance]=await Promise.all([
     db.rpc(contractor?"has_contractor_pro":"has_client_premium_preview").abortSignal(controller.signal),
     contractor?db.rpc("my_quote_quota").abortSignal(controller.signal):Promise.resolve(null),
    ]);
    if(!active||controller.signal.aborted)return;
    const status=resolveRenovaPackage(true,entitlement.data,entitlement.error);
    const quota=allowance&&!allowance.error?readConsistentPreviewAllowance(status,allowance.data):null;
    setView({subject,status,quota});
   }catch{if(active&&!controller.signal.aborted)setView({subject,status:"unverified",quota:null});}
   finally{window.clearTimeout(timeout);}
  };
  void read();
  return()=>{active=false;controller.abort();window.clearTimeout(timeout);};
 },[contractor,subject,refresh]);
 const current=view.subject===subject?view:{subject,status:previewBuild?"checking" as const:"not_ready" as const,quota:null};
 const paidName=contractor?"Pro":"Premium";
 const paid=current.status==="paid";
 const quota=current.quota;
 const exhausted=quota!==null&&quota.used>=quota.limit;
 const paidHref=contractor?"/ponude-radionica":"/kalkulator/premium-plan";
 const catalog=contractor?"/pretplata?audience=contractor":"/pretplata?audience=client";

 return <section className="panel" aria-labelledby="dashboard-package" style={{marginBottom:16}}>
  <p className="eyebrow">{contractor?"ZA IZVOĐAČE":"ZA KLIJENTE"}</p>
  <h2 id="dashboard-package">Moj paket</h2>
  <p role="status">{current.status==="checking"?"Provjeravamo paket na tvom računu…":
   current.status==="unverified"?"Paket nije potvrđen. Osnovni alati i prethodni rad ostaju dostupni.":
   paid?<strong>Trenutni paket: {paidName} · test</strong>:
   <strong>Trenutni paket: Free (besplatno)</strong>}</p>
  {previewBuild&&current.status!=="not_ready"&&<button type="button" className="light" disabled={current.status==="checking"} onClick={()=>setRefresh(i=>i+1)}>Osvježi paket i limit</button>}
  {previewBuild&&contractor&&(current.status==="free"||current.status==="paid")&&!quota&&<p className="muted">Brojač nije potvrđen. Možeš ponovno provjeriti paket i limit.</p>}
  {quota&&<div className={exhausted?"notice":undefined} aria-label="Mjesečni limit ponuda">
   <p><strong>{quota.used} / {quota.limit}</strong> poslanih ponuda ovaj mjesec. {describeQuoteAllowance(quota)}</p>
   <p className="muted">Brojač se obnavlja {resetDate.format(new Date(quota.resetsAt))}</p>
   {exhausted&&<p>Stare ponude i poruke ostaju dostupne. {paid?null:<Link href={catalog}>Pogledaj probni Pro paket</Link>}</p>}
  </div>}
  {paid?<Link className="btn lime" href={paidHref}>{contractor?"Otvori radionicu ponuda":"Otvori detaljni plan"}</Link>:
   <p>{contractor?"Profil, pregled upita, ručne ponude i poruke.":"Kalkulator, privatni planovi, upiti, pregled ponuda i poruke."}</p>}
  <details>
   <summary style={{cursor:"pointer",padding:"12px 0",fontWeight:650}}>{paid?"Usporedi pakete":"Što dodaje "+paidName+"?"}</summary>
   <p>{contractor?"Veći mjesečni limit slanja, predlošci ponuda i radionica za izvoz.":"U pripremi: usporedba PDF ponuda uz izvore te detaljni budžet kupaonice po fazama."}</p>
   <p className="muted">{current.status==="not_ready"?"Plaćeni paketi još nisu u prodaji. Nova ograničenja nisu uključena.":"Ovo je probno okruženje i nema stvarne naplate."}</p>
   <Link href={catalog}>Usporedi Free i {paidName}</Link>
   {!contractor&&<> · <Link href="/premium-projekt-proba">Ogledni Premium projekt</Link></>}
  </details>
 </section>;
}
