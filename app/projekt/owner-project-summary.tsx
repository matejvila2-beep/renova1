"use client";
import {useState} from "react";
import {estimateCalculatorTiming,timingPresets,type TimingPreset} from "@/lib/calculator-planning";
import type {summarizeProject} from "@/lib/project-overview";

const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const date=new Intl.DateTimeFormat("hr-HR",{dateStyle:"medium",timeZone:"UTC"});
const money=(n:number|null)=>n===null?"Nije zadano":euro.format(n/100);
const day=(s:string)=>date.format(new Date(s+"T00:00:00Z"));
type Summary=ReturnType<typeof summarizeProject>;

export default function OwnerProjectSummary({summary,propertyType,area}:{summary:Summary;propertyType:unknown;area:unknown}){
 const bathroom=typeof propertyType==="string"&&propertyType.trim().toLocaleLowerCase("hr-HR")==="kupaonica";
 const [mode,setMode]=useState<TimingPreset|"">("");
 const [floor,setFloor]=useState(()=>typeof area==="string"||typeof area==="number"?String(area).replace(".",","):"");
 const [unknown,setUnknown]=useState(false);
 const estimate=mode?estimateCalculatorTiming(mode,floor,unknown):null;
 const cards=[
  {label:"Tvoj budžet",value:money(summary.budgetCents)},
  {label:"Procjene iz zadataka",value:summary.plannedCents===null?"Još nisu unesene":money(summary.plannedCents),note:summary.plannedCount?summary.plannedCount+" od "+summary.taskCount+" zadataka s iznosom":null},
  {label:"Prihvaćena ponuda",value:summary.hasMultipleAccepted?"Pogledaj ponude":summary.acceptedCents===null?"Još nije evidentirana":money(summary.acceptedCents)},
  {label:"Evidentirani izdaci",value:summary.expenseCount?money(summary.actualCents):"Još nisu uneseni",note:summary.remainingCents!==null?(summary.remainingCents<0?"Iznad budžeta za "+money(-summary.remainingCents):"Preostaje "+money(summary.remainingCents)):null},
 ];
 return <section className="panel" aria-labelledby="owner-project-summary" style={{margin:"0 0 16px"}}>
  <h2 id="owner-project-summary" style={{margin:"0 0 12px"}}>Trošak i vrijeme za ovaj projekt</h2>
  <dl style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(150px,100%),1fr))",gap:10,margin:0}}>
   {cards.map(({label,value,note})=><div key={label} style={{padding:10,border:"1px solid var(--line)",borderRadius:10,minWidth:0}}>
    <dt className="muted">{label}</dt><dd style={{margin:"4px 0 0",fontWeight:750,overflowWrap:"anywhere"}}>{value}</dd>{note&&<dd className="muted" style={{margin:"4px 0 0"}}>{note}</dd>}
   </div>)}
  </dl>
  <p className="muted" style={{margin:"8px 0 12px"}}>Iznosi nisu za zbrajanje: procjene i ponuda mogu pokrivati stavke koje si već evidentirao/la kao izdatak.</p>
  <p style={{margin:"0 0 6px"}}><strong>Tvoj raspored zadataka:</strong> {summary.span?`${day(summary.span.first)} do ${day(summary.span.last)} · ${summary.span.days} kalendarskih dana`:"Zadaj datume u planu radova."}</p>
  {summary.span&&<p className="muted" style={{margin:"0 0 6px"}}>{summary.span.count} od {summary.taskCount} zadataka s valjanim početkom i završetkom. Raspon uključuje razmake i nije trajanje svih radova.</p>}
  {bathroom?<details style={{marginTop:8,borderTop:"1px solid var(--line)"}}><summary style={{cursor:"pointer",minHeight:44,padding:"11px 0",fontWeight:750}}>Renovina okvirna procjena trajanja</summary>
   <p className="muted" style={{marginTop:0}}>Usporedi s rasponom za kupaonicu od 4 do 6 m² poda. Tvoji datumi ostaju nepromijenjeni.</p>
   <div className="grid2"><div className="field"><label htmlFor="project-timing-scope">Obuhvat kupaonice</label><select id="project-timing-scope" value={mode} onChange={e=>setMode(e.target.value as TimingPreset|"")}><option value="">Odaberi obuhvat</option>{Object.entries(timingPresets).map(([id,preset])=><option key={id} value={id}>{preset.label}</option>)}</select></div>
   <div className="field"><label htmlFor="project-timing-area">Površina poda kupaonice (m²)</label><input id="project-timing-area" value={floor} maxLength={10} inputMode="decimal" onChange={e=>setFloor(e.target.value)}/></div></div>
   <label style={{display:"inline-flex",alignItems:"center",gap:8,minHeight:44}}><input type="checkbox" checked={unknown} onChange={e=>setUnknown(e.target.checked)}/> Ima vlage, novog estriha ili nepoznanica u podlozi</label>
   {mode&&<p className="muted">{timingPresets[mode].scope}</p>}
   <p role="status">{estimate?.kind==="range"?<strong>{estimate.calendarDays.join("–")} kalendarskih dana</strong>:estimate?.kind==="site-check"?"Za ovaj opseg ili stanje treba pregled prije procjene.":mode?"Upiši površinu poda.":""}</p>
   {estimate?.kind==="range"&&<p className="muted">Uz spremne materijale i termin ekipe. Ne uključuje čekanje termina ili isporuke i ne predstavlja dogovoreni rok.</p>}
   <a className="btn light" href="/kalkulator#calc-duration-title" style={{minHeight:44}}>Metodologija i izvori u kalkulatoru ↗</a>
  </details>:<p className="muted" style={{margin:"0 0 6px"}}>Za ovaj tip projekta ovdje još nema dovoljno podataka za Renovinu procjenu cijelog trajanja.</p>}
 </section>;
}
