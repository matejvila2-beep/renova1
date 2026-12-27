"use client";
import {useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {buildRenovationPhases,phaseScopes,readPhaseInputs,readPhasePriority,type PhaseScope,type RenovationRoom} from "@/lib/renova-renovation-phases";
const aiPreview=process.env.NEXT_PUBLIC_RENOVA_PHASE_AI_PREVIEW==="true"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://llpmfoudzefuxzowfaps.supabase.co";
export default function PhaseSuggestion({room,onApply,busy,demo=false}:{room:RenovationRoom;onApply:(scope:PhaseScope[])=>void;busy:boolean;demo?:boolean}){
 const [scope,setScope]=useState<PhaseScope[]>([]);
 const [notice,setNotice]=useState("");
 const [priority,setPriority]=useState("");
 const [loading,setLoading]=useState(false);
 const revision=useRef(0);
 const phases=buildRenovationPhases({room,scope});
 function toggle(key:PhaseScope){
  revision.current++;setPriority("");setNotice("");
  setScope(prev=>prev.includes(key)?prev.filter(x=>x!==key):[...prev,key]);
 }
 async function askForPriority(){
  const input=readPhaseInputs({room,scope});
  if(!input||loading)return;
  const version=revision.current;
  setLoading(true);setPriority("");setNotice("");
  try{
   const {data:{session}}=await createClient().auth.getSession();
   if(!session)throw new Error();
   const res=await fetch("/api/ai/renovation-phases",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
    body:JSON.stringify(input),signal:AbortSignal.timeout(10000),
   });
   const step=res.ok?readPhasePriority(await res.json(),input):null;
   if(!step)throw new Error();
   if(version===revision.current)setPriority(step.title);
  }catch{if(version===revision.current)setNotice("AI trenutačno nije dostupan. Prijedlog faza prema označenim radovima i dalje možeš koristiti.");}
  finally{setLoading(false);}
 }
 return <details className="panel" style={{padding:14}} open={demo||undefined}>
  <summary style={{cursor:"pointer",fontWeight:700}}>Prilagodi faze odabranim radovima</summary>
  <fieldset style={{marginTop:12}}><legend>Što točno mijenjaš?</legend>
   <div style={{display:"flex",flexWrap:"wrap",gap:12}}>{phaseScopes.map(([key,label])=><label key={key} style={{display:"flex",alignItems:"center",gap:5,minHeight:44}}><input type="checkbox" checked={scope.includes(key)} onChange={()=>toggle(key)}/>{label}</label>)}</div>
  </fieldset>
  {phases.length?<><ol style={{paddingInlineStart:20}}>{phases.map(step=><li key={step.key}>{step.title}</li>)}</ol>
    <p className="muted">Ovo je početni redoslijed, bez izmišljenih rokova ili cijena. Provjeri radove s izvođačem.</p>
    <button type="button" className="light" onClick={()=>onApply(scope)} disabled={busy}>Upotrijebi ove faze</button>
    {aiPreview&&!demo&&<button type="button" className="light" style={{marginInlineStart:8}} disabled={loading||busy} onClick={()=>void askForPriority()}>{loading?"Provjeravam…":"Pitaj AI što prvo provjeriti"}</button>}
   </>:<p className="muted">Označi barem jedan rad za prilagođeni plan.</p>}
  {priority&&<p role="status"><strong>AI predlaže da prvo provjeriš:</strong> {priority}</p>}
  {notice&&<p role="status">{notice}</p>}
 </details>;
}
