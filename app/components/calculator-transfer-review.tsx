import type {ReactNode} from "react";
import {transferQuantity,type CalculatorTransfer} from "@/lib/calculator-project-handoff";

export default function CalculatorTransferReview({transfer,title,description,children}:{transfer:CalculatorTransfer;title:string;description:string;children?:ReactNode}){
 return <section className="panel" aria-labelledby="calc-transfer-title" style={{margin:"0 0 16px",borderLeft:"4px solid #34764d",minWidth:0}}>
  <span className="eyebrow">Iz kalkulatora</span>
  <h2 id="calc-transfer-title" style={{margin:"4px 0"}}>{title}</h2>
  <p className="muted" style={{margin:"6px 0"}}>{description}</p>
  <details style={{margin:"6px 0"}}>
   <summary style={{cursor:"pointer",minHeight:44,padding:"11px 0"}}>Pregled popisa ({transfer.draft.lines.length})</summary>
   <ul style={{paddingLeft:23,overflowWrap:"anywhere"}}>{transfer.draft.lines.map((line,i)=><li key={i}>{line.label} · {transferQuantity(line)}</li>)}</ul>
  </details>
  {children}
 </section>;
}
