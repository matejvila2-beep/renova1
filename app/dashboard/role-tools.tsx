import Link from "next/link";
import {renovationTools} from "@/lib/renovation-tools";

type Tool={label:string;href:string};
const calculator={label:"Kalkulator",href:"/kalkulator"};
const planner={label:"Privatni planer",href:"/privatni-planer"};
const diyPlans={label:"Moji privatni planovi",href:"/moji-planovi"};
const newProject={label:"Novi projekt",href:"/novi-projekt"};
const messages={label:"Poruke u projektima",href:"#poruke-u-projektima"};
const packageLink={label:"Moj paket i dostupnost",href:"#dashboard-package"};

export default function RoleTools({role,hasMessages,hasInterests}:{role:"client"|"contractor";hasMessages:boolean;hasInterests:boolean}){
 const client=role==="client";
 const primary:Tool[]=client?[calculator,planner,newProject,diyPlans]:[
  {label:"Otvoreni upiti",href:"#otvoreni-projekti"},
  {label:"Moj profil",href:"/izvodac-profil"},
  {label:"Poslane ponude",href:"#moje-ponude"},
  {label:"Dogovoreni poslovi",href:"#prihvacene-ponude"},
 ];
 const explore:Tool[]=client?renovationTools.filter(tool=>tool.id==="ideas"||tool.id==="diy"||tool.id==="quotes").map<Tool>(tool=>({
  href:tool.href,label:tool.id==="quotes"?"Primjer usporedbe ponuda":tool.menu,
 })).concat({label:"Pronađi izvođače",href:"/izvodaci"}):[];
 const review:Tool[]=client?[{label:"Moje renovacije",href:"#moje-renovacije"},{label:"Ponude po projektu",href:"#ponude-po-projektu"}]:
  hasInterests?[{label:"Poslani interesi",href:"#poslani-interesi"}]:[];
 review.push(packageLink);
 if(!client)review.push({label:"Isprobaj Pro predložak · Uskoro dostupno",href:"/pretplata#primjer-predloska"});
 return <nav aria-label={client?"Brzi alati za renovaciju":"Brzi alati za izvođače"} className="panel" style={{margin:"0 0 16px",padding:"12px 14px"}}>
  <div className="eyebrow">{client?"ZA KLIJENTE":"ZA IZVOĐAČE"}</div>
  <h2 style={{margin:"4px 0 10px"}}>Brzi alati</h2>
  <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
   {primary.map(tool=><Link className="btn light" key={tool.href} href={tool.href} style={{minHeight:44,flex:"1 1 125px",textAlign:"center"}}>{tool.label}</Link>)}
  </div>
  {hasMessages&&<Link href={messages.href} style={{display:"inline-flex",alignItems:"center",minHeight:44,marginTop:4,fontWeight:700,color:"var(--green)"}}>{messages.label} →</Link>}
  <details style={{borderTop:"1px solid var(--line)",marginTop:hasMessages?4:10}}>
   <summary style={{cursor:"pointer",minHeight:44,padding:"11px 0",fontWeight:700,color:"var(--green)"}}>{client?"Još alata i pregled":"Još iz pregleda"}</summary>
   <div style={{display:"grid",gap:10,paddingBottom:8}}>
    {explore.length>0&&<div><div className="eyebrow">IDEJE I PRIPREMA</div><ToolLinks tools={explore}/></div>}
    <div><div className="eyebrow">{client?"MOJA RENOVACIJA":"MOJ RAČUN I RAD"}</div><ToolLinks tools={review}/></div>
   </div>
  </details>
 </nav>;
}

function ToolLinks({tools}:{tools:Tool[]}){
 return <ul style={{listStyle:"none",display:"flex",flexWrap:"wrap",gap:8,padding:0,margin:"5px 0 0"}}>
  {tools.map(tool=><li key={tool.href}><Link className="btn light" href={tool.href} style={{minHeight:44}}>{tool.label}</Link></li>)}
 </ul>;
}
