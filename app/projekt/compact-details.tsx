import type {ReactNode} from "react";

export default function CompactDetails({label, children, initiallyOpen, spacing=0}: {label:ReactNode;children:ReactNode;initiallyOpen?:boolean;spacing?:number}){
 return <details className="panel" open={initiallyOpen||undefined} style={{padding:"0 16px",marginTop:spacing}}>
  <summary style={{cursor:"pointer",minHeight:48,padding:"13px 0",fontWeight:750,overflowWrap:"anywhere"}}>{label}</summary>
  <div style={{paddingBottom:16,minWidth:0}}>{children}</div>
 </details>;
}
