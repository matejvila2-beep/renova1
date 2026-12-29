"use client";
import Link from "next/link";
import {useState} from "react";

const steps=[
 {label:"Tek planiram",title:"Prvo provjeri okvirni budžet.",text:"Odaberi grad i radove. Uz procjenu vidiš izvor cijene prije nego nazoveš izvođača.",cta:"Procijeni budžet",href:"/kalkulator"},
 {label:"Imam ponudu",title:"Provjeri što je stvarno uključeno.",text:"Na besplatnom izmišljenom primjeru usporedi isti opseg, dodatne radove i PDV. Ne moraš učitati svoju ponudu.",cta:"Vidi primjer usporedbe",href:"/pretplata?audience=client#primjer-usporedbe"},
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
   <div key={active} className="compass-answer"><h3>{step.title}</h3><p>{step.text}</p><Link className="compass-link" href={step.href}>{step.cta}<span aria-hidden="true"> ↗</span></Link></div>
  </div>
  <style jsx>{`
   .project-compass{margin:clamp(20px,5vw,68px) 0;display:grid;grid-template-columns:minmax(0, .85fr) minmax(0, 1.15fr);background:#f4f3e8;color:#19352a;border:1px solid #c7d0bc;border-radius:4px 22px 4px 4px;overflow:hidden}
   .compass-choices,.compass-result{padding:clamp(17px,4vw,36px);min-width:0}
   .compass-choices h2{color:#19352a;font-family:Manrope,system-ui,sans-serif;font-size:clamp(1.3rem,3vw,2rem);line-height:1.15;margin:0 0 16px}
   .compass-choices [role=group]{display:flex;flex-wrap:wrap;gap:8px}
   .compass-choices button{min-height:44px;background:transparent;color:#19352a;border:1px solid #7a8b7b;box-shadow:none;padding:7px 12px;transition:background-color .24s,color .24s,border-color .24s}
   .compass-choices button[aria-pressed=true]{background:#dceba9;color:#173a2d;border-color:#dceba9}
   .compass-result{background:#eef1e4;color:#173a2d;min-height:184px;border-left:1px solid #c7d0bc}
   .compass-answer{animation:compass-change .28s cubic-bezier(.22,.7,.25,1) both}
   @keyframes compass-change{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
   .compass-answer h3{color:inherit;font-size:clamp(1.3rem,2.8vw,2.2rem);line-height:1.12;margin:0}
   .compass-answer p{margin:10px 0 3px;line-height:1.5}
   .compass-answer :global(.compass-link){display:inline-flex;align-items:center;gap:7px;min-height:44px;text-decoration:underline;text-underline-offset:3px;font-weight:750;color:#173a2d}
   .compass-choices button:focus-visible{outline:2px solid #173a2d;outline-offset:3px}.compass-answer :global(.compass-link:focus-visible){outline:2px solid #173a2d;outline-offset:3px}
   @media(max-width:680px){.project-compass{grid-template-columns:1fr;border-radius:16px}.compass-result{min-height:206px;border-left:0;border-top:1px solid #c7d0bc}}
   @media(prefers-reduced-motion:reduce){.compass-answer{animation:none}.compass-choices button{transition:none}}
  `}</style>
 </section>;
}
