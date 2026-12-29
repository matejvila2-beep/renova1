"use client";
import Link from "next/link";
import HomeArrow from "./home-arrow";
import {useState} from "react";

const steps=[
 {label:"Tek planiram",title:"Prvo provjeri okvirni budžet.",text:"Odaberi grad i radove. Uz procjenu vidiš izvor cijene prije nego nazoveš izvođača.",cta:"Procijeni budžet",href:"/kalkulator"},
 {label:"Imam ponudu",title:"Provjeri što je stvarno uključeno.",text:"Pogledaj izmišljeni primjer provjere opsega i PDV-a. Za usporedbu vlastitih ponuda za kupaonicu unesi stavke ručno.",cta:"Vidi primjer usporedbe",href:"/pretplata?audience=client#primjer-usporedbe"},
 {label:"Radim sam",title:"Posloži posao svojim tempom.",text:"Odaberi prostor, pripremi redoslijed i vodi radove bez slanja upita izvođačima.",cta:"Kreni putem Radim sam",href:"/radim-sam"},
] as const;

export default function HomeNextStep(){
 const [active,setActive]=useState(0);
 const step=steps[active];
 return <section className="project-compass" aria-labelledby="compass-title">
  <div className="compass-choices">
   <h2 id="compass-title">Gdje si s renovacijom?</h2>
   <div role="group" aria-label="Faza renovacije">{steps.map((item,index)=><button type="button" key={item.label} aria-controls="compass-result" aria-pressed={active===index} onClick={()=>setActive(index)}>{item.label}</button>)}</div>
  </div>
  <div id="compass-result" className="compass-result" aria-live="polite">
   <div key={active} className="compass-answer"><h3>{step.title}</h3><p>{step.text}</p>{active===1 && <Link className="compass-link" href="/pilot/osijek-kupaonica/usporedba">Unesi dvije ponude za kupaonicu <HomeArrow /></Link>}<Link className="compass-link" href={step.href}>{step.cta}<HomeArrow /></Link></div>
  </div>
  <style jsx>{`
   .project-compass{
     display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
     gap:clamp(28px,5vw,74px);align-items:center;color:#173f30;
     padding-block:clamp(42px,6vw,84px);border-bottom:1px solid #bac8b9;
   }
   .compass-choices h2{
     margin:0 0 26px;color:inherit;letter-spacing:-.05em;
     font:800 clamp(1.9rem,3.45vw,2.85rem)/1.12 Manrope,Arial,sans-serif;
   }
   .compass-choices [role=group]{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid #acbdac}
   .compass-choices button{
     padding:12px 5px;min-height:52px;background:none;color:#365242;box-shadow:none;
     font-size:clamp(.84rem,1.35vw,1rem);border-radius:0;transform:none;transition:none;
   }
   .compass-choices button:hover{background:#edf1e5;box-shadow:none;transform:none}
   .compass-choices button[aria-pressed=true]{color:#173f30;box-shadow:inset 0 -3px #173f30}
   .compass-result{padding:clamp(22px,3vw,40px);min-height:220px;display:grid;align-items:center;border-left:1px solid #bac8b9}
   .compass-answer h3{
     margin:0;color:inherit;font:italic 400 clamp(1.8rem,3vw,2.6rem)/1.07 "Times New Roman",Georgia,serif;
     letter-spacing:-.04em;text-wrap:balance;
   }
   .compass-answer p{margin:14px 0 5px;color:#375042;line-height:1.55;max-width:48ch}
   .compass-answer :global(.compass-link){display:flex;width:fit-content;align-items:center;gap:8px;min-height:48px;text-decoration:underline;text-underline-offset:4px;font-weight:700}
   .compass-choices button:focus-visible,.compass-answer :global(.compass-link:focus-visible){outline:3px solid #185c3e;outline-offset:3px;position:relative;z-index:1}
   @media(max-width:800px){
     .project-compass{grid-template-columns:1fr;gap:0}
     .compass-choices h2{margin-bottom:18px}
     .compass-result{min-height:0;padding:26px 0 0;border:0}
     .compass-choices button{font-size:clamp(.8rem,3.6vw,.96rem);padding-inline:3px}
   }
   @media(prefers-reduced-motion:no-preference){
     .compass-choices button{transition:background-color .16s,color .16s}
     .compass-answer{animation:compass-change .18s ease-out}
     @keyframes compass-change{from{opacity:.5;transform:translateY(3px)}to{opacity:1;transform:none}}
   }
  `}</style>
 </section>;
}
