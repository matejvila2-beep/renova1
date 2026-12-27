"use client";
import {useState} from "react";
import PhaseSuggestion from "../novi-projekt/phase-suggestion";
import {buildRenovationPhases,type PhaseScope,type RenovationRoom} from "@/lib/renova-renovation-phases";
export default function PhaseDemo(){
 const [room,setRoom]=useState<RenovationRoom>("Kupaonica");
 const [applied,setApplied]=useState<PhaseScope[]>([]);
 return <main className="page"><div className="wrap">
  <header className="pagehead"><p className="eyebrow">RENOVA · proba</p><h1>Faze prema tvojim radovima</h1>
   <p className="muted">Ovo je demonstracija bez prijave, objave projekta ili stvarne naplate. Osnovni prijedlog ne koristi AI poziv.</p></header>
   <div className="field"><label htmlFor="phase-demo-room">Vrsta prostora</label><select id="phase-demo-room" value={room} onChange={e=>{setApplied([]);setRoom(e.target.value as RenovationRoom);}}>
    {["Kupaonica","Kuhinja","Stan","Kuća"].map(x=><option key={x}>{x}</option>)}
   </select></div>
   <PhaseSuggestion key={room} room={room} onApply={setApplied} busy={false} demo/>
   {applied.length>0&&<section aria-labelledby="phase-demo-result" className="panel" style={{marginTop:16}}>
    <h2 id="phase-demo-result">Tvoj odabrani plan</h2>
    <p role="status">U stvarnom projektu ove bi se faze spremile tek kad potvrdiš objavu.</p>
    <ol>{buildRenovationPhases({room,scope:applied}).map(step=><li key={step.key}>{step.title}</li>)}</ol>
    </section>}
  </div></main>;
}
