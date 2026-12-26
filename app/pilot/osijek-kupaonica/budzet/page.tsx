"use client";

import Link from "next/link";
import { useState } from "react";
import { buildBudget, EMPTY_BUDGET, type BudgetFields } from "@/lib/osijek-budget-plan";

const PILOT="/pilot/osijek-kupaonica";
const money=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const labels={limit:"Moj ukupni budžet",quote:"Konačan iznos iz ponude",materials:"Materijal i oprema koje kupujem sam",other:"Ostali troškovi izvan ponude",reserve:"Rezerva koju želim ostaviti"} as const;
const notes={
 limit:"Iznos koji želiš izdvojiti za renovaciju.",
 quote:"Upiši konačan iznos za plaćanje, s PDV-om ako se obračunava. Ne koristi djelomični zbroj iz usporedbe.",
 materials:"Samo ono što izvođač nije uračunao u ponudu.",
 other:"Npr. odvoz, dostava ili drugi radovi, samo ako nisu već u ponudi.",
 reserve:"Odredi iznos sam. Alat ga ne procjenjuje."
} as const;
const EXAMPLE:BudgetFields={limit:"6500",quote:"5300",materials:"450",other:"140",reserve:"400"};
const euro=(cents:number)=>money.format(cents/100);

export default function BathroomBudget(){
 const [fields,setFields]=useState<BudgetFields>(EMPTY_BUDGET);
 const [demo,setDemo]=useState(false);
 const [notice,setNotice]=useState("");
 const result=buildBudget(fields);
 const hasInput=Object.values(fields).some(v=>v.trim()!=="");
 const canCopy=result.total!==null&&result.balance!==null;
 const balanceText=result.balance===null?"":result.balance===0?"Točno na granici budžeta":result.balance>0?"Ostaje u budžetu":"Iznad budžeta";
 async function copy(){
  const {total,balance,values}=result;
  if(total===null||balance===null||values.limit===null||values.quote===null)return;
  const lines=["Plan budžeta · adaptacija kupaonice",demo?"Iznosi su iz izmišljenog primjera.":"","Budžet: "+euro(values.limit),"Ponuda: "+euro(values.quote),...(["materials","other","reserve"] as const).map(key=>values[key]===null?labels[key]+": nije uneseno":labels[key]+": "+euro(values[key])), "Ponuda + dodaci + rezerva: "+euro(total),balanceText+(balance!==0?": "+euro(Math.abs(balance)):"")];
  try{await navigator.clipboard.writeText(lines.filter(Boolean).join("\n"));setNotice("Sažetak je kopiran.");}
  catch{setNotice("Kopiranje nije dostupno. Sažetak možeš označiti i kopirati ručno.");}
 }
 function field(key:keyof BudgetFields, optional=false){
  const invalid=result.invalid.includes(key);
  return <div className="budget-field" key={key}>
    <label htmlFor={"budget-"+key}>{labels[key]}{optional&&<span> · neobavezno</span>}</label>
    <div className="budget-input"><input id={"budget-"+key} inputMode="decimal" maxLength={14} placeholder="npr. 1200,50" value={fields[key]} aria-invalid={invalid} aria-describedby={"help-"+key} onChange={(e)=>{setFields(p=>({...p,[key]:e.target.value}));setNotice("");}}/><span aria-hidden="true">€</span></div>
    <small id={"help-"+key} className={invalid?"budget-error":undefined}>{invalid?"Upiši iznos bez razdjelnika tisućica, npr. 1200,50.":notes[key]}</small>
  </div>;
 }
 return <main className="page budget-screen">
  <div className="wrap">
   <a className="budget-skip" href="#budget-form">Preskoči na iznose</a>
   <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href={PILOT+"/usporedba"}>← Usporedba ponuda</Link></nav>
   <header className="budget-hero">
    <p className="budget-kicker">RENOVA PILOT · KUPAONICA</p>
    <h1>Stane li renovacija u tvoj budžet?</h1>
    <p>Ponuda nije uvijek cijeli trošak. Dodaj ono što sam kupuješ i rezervu koju želiš ostaviti.</p>
    {!hasInput&&<button type="button" className="btn lime" onClick={()=>{setFields(EXAMPLE);setDemo(true);setNotice("");}}>Isprobaj s primjerom</button>}
   </header>
   {demo&&<p className="budget-note"><strong>Izmišljeni primjer koji možeš uređivati.</strong> Iznosi nisu tržišne cijene.</p>}
   <div className="budget-grid">
    <section id="budget-form" tabIndex={-1} aria-labelledby="budget-inputs-title" className="budget-card">
     <p className="budget-kicker">01 / UNOS</p><h2 id="budget-inputs-title">Upiši iznose u eurima</h2>
     {field("limit")}{field("quote")}
     <details className="budget-disclosure">
      <summary>Dodaj troškove i rezervu <small>{result.invalid.some(key=>key!=="limit"&&key!=="quote")?"Provjeri dodatne iznose":result.emptyOptional.length===3?"Neobavezno":(3-result.emptyOptional.length)+" uneseno"}</small></summary>
      <fieldset className="budget-extras" aria-label="Što još treba uračunati?">{field("materials",true)}{field("other",true)}{field("reserve",true)}</fieldset>
     </details>
     <a href="#budget-result">Vidi svoj sažetak ↓</a>
    </section>
    <section id="budget-result" tabIndex={-1} aria-labelledby="budget-result-title" className="budget-card budget-summary">
     <p className="budget-kicker">02 / SAŽETAK</p><h2 id="budget-result-title">Plan po tvojim iznosima</h2>
     <dl>
      <div><dt>Budžet</dt><dd>{result.values.limit===null?"Nije unesen":euro(result.values.limit)}</dd></div>
      <div><dt>Ponuda izvođača</dt><dd>{result.values.quote===null?"Nije unesena":euro(result.values.quote)}</dd></div>
      {(["materials","other","reserve"] as const).map(key=><div key={key}><dt>{labels[key]}</dt><dd>{result.values[key]===null?"Nije uračunato":euro(result.values[key])}</dd></div>)}
      <div className="budget-total"><dt>Ponuda + dodaci + rezerva</dt><dd>{result.total===null?"Nije izračunato":euro(result.total)}</dd></div>
     </dl>
     {result.balance!==null&&<div className={result.balance<0?"budget-outcome budget-over":"budget-outcome"}><strong>{balanceText}</strong>{result.balance!==0&&<span>{euro(Math.abs(result.balance))}</span>}</div>}
     {result.invalid.length>0?<p className="budget-help">Ispravi označene iznose za potpuni izračun.</p>:result.balance===null?<p className="budget-help">Unesi budžet i konačan iznos ponude za usporedbu.</p>:null}
     {result.emptyOptional.length>0&&<p className="budget-help">Prazna neobavezna polja nisu uračunata. Ne znače da tih troškova neće biti.</p>}
     <p className="budget-help">Izračun koristi samo tvoj unos. Ne sprema se i ništa se ne šalje.</p>
     {canCopy&&<button type="button" className="btn light" onClick={()=>void copy()}>Kopiraj sažetak</button>}
     <p role="status" className="budget-feedback">{notice}</p>
    </section>
   </div>
  </div>
  <style jsx>{`
   .budget-screen{padding-bottom:50px}
   .budget-skip{position:absolute;top:8px;left:8px;z-index:20;padding:10px 13px;border-radius:8px;background:#fff;color:#173d2e;transform:translateY(-200%)}
   .budget-skip:focus{transform:translateY(0)}
   .budget-screen a:focus-visible,.budget-screen button:focus-visible,.budget-screen input:focus-visible,.budget-card:focus-visible{outline:2px solid #34764d;outline-offset:3px}
   .budget-hero{margin:clamp(20px,5vw,56px) 0 15px;padding:clamp(22px,6vw,60px);border-radius:24px;background:#193d2d;color:white}
   .budget-hero h1{color:#fff;font-size:clamp(2rem,7vw,4rem);line-height:1.04;letter-spacing:-.04em;max-width:17ch;margin:.25em 0}
   .budget-hero p:not(.budget-kicker){color:#e2eee6;max-width:56ch;line-height:1.55}
   .budget-kicker{font-size:.72rem;letter-spacing:.13em;font-weight:800;margin:0;color:#315d42}.budget-hero .budget-kicker{color:#dcf68c}
   .budget-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}
   .budget-card{padding:clamp(16px,4vw,36px);border:1px solid #dfe8df;border-radius:20px;min-width:0;background:#fff;scroll-margin:20px}
   .budget-card h2{margin:.35em 0 .65em}.budget-summary{background:#f2f6ef}
   .budget-field{display:grid;gap:5px;margin-bottom:14px}.budget-field label,.budget-extras legend{font-weight:750}.budget-field label span{font-weight:500;color:#4d6255}
   .budget-field small,.budget-help{color:#4d6255;line-height:1.5}.budget-field .budget-error{color:#80372e}
   .budget-input{position:relative}.budget-input>span{position:absolute;right:13px;top:11px;color:#4d6255;pointer-events:none}
   .budget-input input{width:100%;padding-right:34px;min-height:44px;font-size:16px}.budget-input input[aria-invalid=true]{border-color:#a3433c}
   .budget-disclosure{margin:12px 0;padding:0 12px;border:1px solid #dfe8df;border-radius:12px}
   .budget-disclosure summary{min-height:44px;padding:12px 0;cursor:pointer;color:#254938;font-weight:750}
   .budget-disclosure summary small{display:block;padding-left:14px;font-weight:500;color:#4d6255}
   .budget-disclosure summary:focus-visible{outline:2px solid #34764d;outline-offset:3px}
   .budget-extras{margin:8px 0 12px;padding:0;border:0;min-width:0}.budget-extras legend{margin-bottom:10px}
   .budget-card a,.budget-card button,.budget-hero button{min-height:44px}.budget-card a{display:inline-flex;align-items:center;text-decoration:underline;text-underline-offset:3px}
   .budget-note,.budget-outcome{background:#e5efdc;color:#244b36;padding:13px 15px;border-radius:12px;line-height:1.55}
   .budget-outcome{display:flex;justify-content:space-between;align-items:center;gap:9px;flex-wrap:wrap}.budget-outcome span{font-size:clamp(1.15rem,4vw,1.8rem);font-weight:800}
   .budget-over{background:#f8e9e4;color:#75352f}
   dl{margin:0 0 10px}dl div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;border-bottom:1px solid #dce5dc;padding:8px 0}
   dd{margin:0;text-align:right;font-weight:700;font-variant-numeric:tabular-nums}.budget-total{font-weight:800;color:#173d2e}
   .budget-feedback:empty{display:none}.budget-feedback{margin:8px 0 0;color:#295c42}
   @media(max-width:720px){.budget-grid{grid-template-columns:minmax(0,1fr)}}
  `}</style>
 </main>;
}
