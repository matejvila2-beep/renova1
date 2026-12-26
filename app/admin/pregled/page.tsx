import Link from "next/link";
import {requireRenovaOwner} from "../owner-access";

export const metadata={title:"Vlasnički pregled RENOVA",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function VlasnickiPregled(){
 const db=await requireRenovaOwner();
 const checks=[
  {label:"Klijenti",result:db.from("profiles").select("id",{count:"exact",head:true}).eq("role","client")},
  {label:"Izvođači",result:db.from("profiles").select("id",{count:"exact",head:true}).eq("role","contractor")},
  {label:"Otvoreni projekti",result:db.from("projects").select("id",{count:"exact",head:true}).eq("status","open")},
  {label:"Projekti s prihvaćenom ponudom",result:db.from("projects").select("id",{count:"exact",head:true}).eq("status","quoted")},
  {label:"Ponude na čekanju",result:db.from("quotes").select("id",{count:"exact",head:true}).eq("status","sent")},
  {label:"Dovršeni projekti",result:db.from("projects").select("id",{count:"exact",head:true}).eq("status","completed")},
 ];
 const stats=await Promise.all(checks.map(async ({label,result})=>{
  try{const {count,error}=await result;return {label,count:error?null:count};}catch{return {label,count:null};}
 }));
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/admin">Operativna ploča</Link></nav>
  <header className="pagehead"><div className="eyebrow">SAMO ZA VLASNIKA</div><h1>Vlasnički pregled RENOVA</h1><p className="muted">Zbirne brojke bez osobnih podataka i bez mogućnosti izmjene.</p></header>
  <dl className="grid3">{stats.map(({label,count})=><div key={label} className="panel"><dt className="muted">{label}</dt><dd style={{margin:"4px 0 0",fontSize:"1.65rem",fontWeight:700}}>{count===null?"Nedostupno":count.toLocaleString("hr-HR")}</dd></div>)}</dl>
  {stats.some(s=>s.count===null)&&<p role="status" className="muted">Dio brojki nije dostupan. Ponovno učitaj stranicu za novi pokušaj.</p>}
 </div></main>;
}
