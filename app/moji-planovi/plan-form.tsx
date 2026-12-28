"use client";
import {useState,type FormEvent} from "react";
import {timingPresets,type TimingPreset} from "@/lib/calculator-planning";
import {blankPlan,validatePlan,type PlanDraft} from "./model";
import styles from "./diy.module.css";

type Values=NonNullable<ReturnType<typeof validatePlan>["data"]>;
export default function PlanForm({initial=blankPlan,revealArea=false,action,onSave}:{initial?:PlanDraft;revealArea?:boolean;action:string;onSave:(values:Values)=>Promise<void>}){
 const [draft,setDraft]=useState(initial);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const field=<K extends keyof PlanDraft>(key:K,value:PlanDraft[K])=>{setDraft(current=>({...current,[key]:value}));setError("");};
 const handle=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(busy)return;
  const parsed=validatePlan(draft);
  if(!parsed.data){setError(parsed.error);return;}
  setBusy(true);setError("");
  try{await onSave(parsed.data);}catch{setError("Projekt nije spremljen. Tvoj unos je ostao u obrascu. Pokušaj ponovno.");}finally{setBusy(false);}
 };
 return <form className="form" onSubmit={handle}>
   <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
    <div className="field"><label htmlFor="diy-plan-title">Naziv privatnog projekta</label><input id="diy-plan-title" autoComplete="off" maxLength={120} required value={draft.title} onChange={event=>field("title",event.target.value)}/></div>
    <div className="grid2">
     <div className="field"><label htmlFor="diy-plan-budget">Moj budžet (€)</label><input id="diy-plan-budget" inputMode="decimal" maxLength={12} value={draft.budget} onChange={event=>field("budget",event.target.value)}/></div>
     <div className="field"><label htmlFor="diy-plan-target">Moje željeno trajanje (dani)</label><input id="diy-plan-target" inputMode="numeric" maxLength={4} value={draft.target} onChange={event=>field("target",event.target.value)}/></div>
    </div>
    <details className={"panel "+styles.details} style={{marginBottom:12}} open={Boolean(revealArea||initial.scope||initial.estimateMin||initial.estimateMax)||undefined}>
     <summary>Opcionalno: procjena cijene i trajanja</summary>
     <div className="grid2">
      <div className="field"><label htmlFor="diy-estimate-min">Moja niža procjena (€)</label><input id="diy-estimate-min" inputMode="decimal" maxLength={12} value={draft.estimateMin} onChange={event=>field("estimateMin",event.target.value)}/></div>
      <div className="field"><label htmlFor="diy-estimate-max">Moja viša procjena (€)</label><input id="diy-estimate-max" inputMode="decimal" maxLength={12} value={draft.estimateMax} onChange={event=>field("estimateMax",event.target.value)}/></div>
     </div>
     <p className="muted">Iznose možeš prepisati iz kalkulatora ili ponude. Ne računaju se kao potrošeni.</p>
     <div className="grid2">
      <div className="field"><label htmlFor="diy-timing-scope">Scenarij za preporučeno trajanje</label><select id="diy-timing-scope" value={draft.scope} onChange={event=>field("scope",event.target.value as TimingPreset|"")}><option value="">Bez odgovarajućeg scenarija</option>{Object.entries(timingPresets).map(([id,preset])=><option key={id} value={id}>{preset.label}</option>)}</select></div>
      <div className="field"><label htmlFor="diy-plan-area">Površina (m²)</label><input id="diy-plan-area" inputMode="decimal" maxLength={10} value={draft.area} onChange={event=>field("area",event.target.value)}/></div>
     </div>
     {draft.scope&&<><p className="muted">{timingPresets[draft.scope].scope}</p><label className={styles.inline}><input type="checkbox" checked={draft.unknowns} onChange={event=>field("unknowns",event.target.checked)}/> Ima vlage, novog klasičnog estriha ili nepoznanica u podlozi</label></>}
     <p className="muted" style={{paddingBottom:12}}>Raspon je dostupan samo za podržane scenarije kupaonice. Ne uključuje čekanje ekipe ili dostavu.</p>
    </details>
    <button type="submit">{busy?"Spremam…":action}</button>
   </fieldset>
   {error&&<p className="notice error" role="alert">{error}</p>}
 </form>;
}
