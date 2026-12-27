"use client";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {contractorTemplates,type Template} from "@/lib/contractor-workshop-preview";
import {getQuoteBlueprint,hasTestQuoteBlueprints,type QuoteBlueprintLine} from "@/lib/contractor-quote-blueprints";
const guard=process.env.NEXT_PUBLIC_RENOVA_PACKAGE_PREVIEW;
const sandbox=process.env.NEXT_PUBLIC_SUPABASE_URL;
export default function QuoteBlueprints({contractorId,available,disabled,onAppend}:{contractorId:string;available:number;disabled:boolean;onAppend:(lines:QuoteBlueprintLine[])=>void}){
 const [verifiedFor,setVerifiedFor]=useState<string|null>(null);
 const [choice,choose]=useState<Template>("bathroom");
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  if(!hasTestQuoteBlueprints(guard,sandbox,"contractor",true)||!location.hostname.endsWith(".vercel.app"))return;
  let active=true;
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),3000);
  (async()=>{
   try{
    const db=createClient();
    const {data:{user},error:userError}=await db.auth.getUser();
    if(userError||user?.id!==contractorId||!active||controller.signal.aborted)return;
    const {data,error}=await db.rpc("has_contractor_pro").abortSignal(controller.signal);
    if(active&&!controller.signal.aborted&&!error&&hasTestQuoteBlueprints(guard,sandbox,"contractor",data))setVerifiedFor(contractorId);
   }catch{}
   finally{window.clearTimeout(timeout);}
  })();
  return()=>{active=false;controller.abort();window.clearTimeout(timeout);};
 },[contractorId]);
 if(verifiedFor!==contractorId)return null;
 const lines=getQuoteBlueprint(choice,available);
 return <section className="panel" style={{marginBottom:12}} aria-labelledby="quote-blueprint-title">
  <h3 id="quote-blueprint-title">Pro · predložak stavki u probi</h3>
  <p>Dodaj samo nazive i jedinice. Količine, cijene i PDV provjeri prema stvarnom poslu. Ništa se ne šalje samo.</p>
  <label htmlFor="quote-blueprint-choice">Predložak za ponudu</label>{" "}
  <select id="quote-blueprint-choice" value={choice} disabled={disabled} onChange={e=>{choose(e.target.value as Template);setNotice("");}}>
   {Object.entries(contractorTemplates).map(([id,t])=><option key={id} value={id}>{t.label}</option>)}
  </select>{" "}
  <button type="button" className="light" disabled={disabled||!lines} onClick={()=>{if(lines){onAppend(lines);setNotice("Stavke su dodane u obrazac, ništa nije poslano.");}}}>Dodaj stavke bez cijena</button>
  {!lines&&<p className="muted">Nema mjesta za ovaj predložak. Ponuda može sadržavati najviše 12 stavki.</p>}
  {notice&&<p role="status">{notice}</p>}
 </section>
}
