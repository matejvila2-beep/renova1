"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Role="client"|"contractor";
type Status="checking"|"free"|"unverified";

export default function MojPaket({role,userId}:{role:Role;userId:string}){
 const [status,setStatus]=useState<Status>("checking");
 const contractor=role==="contractor";
 useEffect(()=>{
  if(!contractor)return;
  let active=true;
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>{controller.abort();if(active)setStatus("unverified");},3500);
  const read=async()=>{
   try{
    const {data,error}=await createClient().from("contractor_subscriptions")
      .select("plan,status").eq("contractor_id",userId).abortSignal(controller.signal).maybeSingle();
    if(active&&!controller.signal.aborted)setStatus(!error&&data?.plan==="free"&&data.status==="free"?"free":"unverified");
   }catch{if(active&&!controller.signal.aborted)setStatus("unverified");}finally{window.clearTimeout(timeout);}
  };
  void read();
  return()=>{active=false;window.clearTimeout(timeout);controller.abort();};
 },[contractor,userId]);

 return <section className="panel" aria-labelledby="dashboard-package" style={{marginBottom:16}}>
  <p className="eyebrow">{contractor?"ZA IZVOĐAČE":"ZA KLIJENTE"}</p>
  <h2 id="dashboard-package">Moj paket</h2>
  {contractor&&<p role="status">{status==="checking"?"Provjeravamo paket na tvom računu…":status==="free"?<><strong>Trenutni paket: Besplatno</strong></>:"Ne možemo potvrditi koji je paket na tvom računu."}</p>}
  <p><strong>{contractor&&status==="free"?"Što ti paket uključuje":"Dostupno bez pretplate"}</strong>{contractor?": javni profil, upiti, ručne ponude i poruke.":": planiranje projekta, upiti, pregled ponuda i praćenje radova."}</p>
  <details>
   <summary style={{cursor:"pointer",padding:"12px 0",fontWeight:650}}>{contractor?"Što donosi Pro?":"Što je planirano za Premium?"}</summary>
   <p>{contractor?"Radionica za sastavljanje i ispis ponuda te privatni predlošci za ponovnu upotrebu stavki.":"Detaljniji kalkulator po fazama i izvoz procjene te planiranje renovacije uz spremljenu inspiraciju."}</p>
   <p className="muted">{contractor?"Contractor Pro · Uskoro dostupno. Kupnja još nije dostupna.":"Client Premium · Uskoro dostupno. Kupnja nije dostupna."}</p>
   {!contractor&&<p className="muted">AI plan renovacije trenutačno nije dostupan na korisničkim računima.</p>}
  </details>
  <Link className="btn light" href={contractor?"/pretplata":"/pretplata?audience=client"}>{contractor?"Prikaži pakete za izvođače":"Pogledaj dostupno za klijente"}</Link>
 </section>;
}
