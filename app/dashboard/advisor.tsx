import Link from "next/link";
import type {ReactNode} from "react";

type Track="client"|"private"|"contractor"|"admin";
export type Advice={track:Track;phase:number;title:string;detail:string;href:string;action:string;hint?:string;profileCities?:boolean};
const paths:Record<Track,string[]>={
 client:["Odaberi kako krećeš","Objavi ili prati upit","Usporedi ponude","Prati radove","Pregledaj završeno"],
 private:["Otvori privatni plan","Vodi zadatke i troškove","Pregledaj završeno"],
 contractor:["Dopuni profil","Pronađi upit","Dogovori i pošalji ponudu","Prati dogovoreni posao","Pregledaj završeno"],
 admin:["Otvori admin panel"],
};
export default function Advisor({advice,children,onProfileCities}:{advice:Advice;children?:ReactNode;onProfileCities:()=>void}){
 const path=paths[advice.track], phase=advice.track==="admin"?"PREGLED ZA ADMINA":(advice.track==="private"?"RADIM SAM":advice.track==="contractor"?"ZA IZVOĐAČE":"MOJA RENOVACIJA")+" · "+advice.phase+"/"+path.length;
 return <section aria-labelledby="dashboard-next-title" className="panel" style={{margin:"0 0 16px",padding:"clamp(16px,4vw,27px)",background:"#edf4e9",borderColor:"#b6cbb2"}}>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
   <span className="eyebrow">Sljedeći korak</span><span className="eyebrow">{phase}</span>
  </div>
  <h2 id="dashboard-next-title" style={{margin:"8px 0 5px",overflowWrap:"anywhere"}}>{advice.title}</h2>
  <p className="muted" style={{margin:"0 0 14px",maxWidth:"62ch",overflowWrap:"anywhere"}}>{advice.detail}</p>
  <Link className="btn" href={advice.href} onClick={advice.profileCities?onProfileCities:undefined} style={{minHeight:44,maxWidth:"100%",whiteSpace:"normal"}}>{advice.action} &rarr;</Link>
  {advice.track!=="admin"&&<details style={{borderTop:"1px solid #bdceba",marginTop:16}}>
   <summary style={{cursor:"pointer",minHeight:44,padding:"11px 0",fontWeight:700,color:"var(--green)"}}>Cijeli put i savjet</summary>
   <ol style={{margin:"0 0 10px",paddingLeft:23,lineHeight:1.75}}>{path.map((name,index)=><li key={name} aria-current={index+1===advice.phase?"step":undefined} style={{fontWeight:index+1===advice.phase?750:400}}>{name}{index+1===advice.phase?" (sada)":""}</li>)}</ol>
   {advice.hint&&<p className="muted" style={{margin:"8px 0"}}>{advice.hint}</p>}{children}
  </details>}
 </section>;
}
