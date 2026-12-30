import Link from "next/link";
import {requireRenovaOwner} from "../owner-access";

export const metadata={title:"Vlasnički pregled RENOVA",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function VlasnickiPregled(){
 const db=await requireRenovaOwner();
 const now=Date.now(), day=86400000;
 const cutoff=new Date(now).toISOString();
 const lastWeek=new Date(now-7*day).toISOString();
 const previousWeek=new Date(now-14*day).toISOString();
 const comparison=([
  {label:"Novi klijenti",table:"profiles",role:"client"},
  {label:"Novi izvođači",table:"profiles",role:"contractor"},
  {label:"Novi projekti",table:"projects",role:null},
  {label:"Nove ponude",table:"quotes",role:null},
 ] as const).map(async ({label,table,role})=>{
  const count=async(start:string,end:string)=>{
   try{
    let q=db.from(table).select("id",{count:"exact",head:true}).gte("created_at",start).lt("created_at",end);
    if(role)q=q.eq("role",role);
    const {count,error}=await q;
    return error?null:count;
   }catch{return null;}
  };
  const [recent,prior]=await Promise.all([count(lastWeek,cutoff),count(previousWeek,lastWeek)]);
  return {label,recent,prior};
 });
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
 const readTraffic=async()=>{
  try{
   const {data,error}=await db.rpc("get_owner_public_traffic_totals");
   if(error||!data||typeof data!=="object")return null;
   const totals=data as Record<string,unknown>;
   const n=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:null;
   return {recentViews:n(totals.recent_views),priorViews:n(totals.prior_views),recentSessions:n(totals.recent_sessions),priorSessions:n(totals.prior_sessions)};
  }catch{return null;}
 };
 const readDaily=async()=>{
  try{
   const {data,error}=await db.rpc("get_owner_public_traffic_daily");
   if(error||!Array.isArray(data)||data.length!==14)return null;
   const safe=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
   return data.map(row=>{
    if(!row||typeof row.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(row.day)||!safe(row.pageviews)||!safe(row.sessions))throw Error("Invalid daily aggregate");
    return {day:row.day,pageviews:row.pageviews,sessions:row.sessions};
   });
  }catch{return null;}
 };
 const [periods,traffic,daily]=await Promise.all([Promise.all(comparison),readTraffic(),readDaily()]);
 // The SQL RPC orders Zagreb calendar days oldest to newest; today is incomplete.
 const completedDays=daily?.slice(0,-1)??[];
 const busiestCount=Math.max(0,...completedDays.map(d=>d.pageviews));
 const busiestDays=busiestCount>0?completedDays.filter(d=>d.pageviews===busiestCount):[];
 const dateLabel=(date:string)=>date.slice(8)+"."+date.slice(5,7)+".";
 const dailyMax=Math.max(1,...(daily??[]).map(d=>Math.max(d.pageviews,d.sessions)));
 const number=(count:number|null)=>count===null?"Nedostupno":count.toLocaleString("hr-HR");
 const unavailable=stats.some(s=>s.count===null)||periods.some(p=>p.recent===null||p.prior===null)||!traffic||Object.values(traffic).some(n=>n===null);
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/admin">Operativna ploča</Link></nav>
  <header className="pagehead"><div className="eyebrow">SAMO ZA VLASNIKA</div><h1>Vlasnički pregled RENOVA</h1><p className="muted">Zbirne brojke bez osobnih podataka i bez mogućnosti izmjene.</p><Link className="btn" href="/admin">Otvori novi vlasnički kontrolni centar →</Link></header>
  <dl className="grid3">{stats.map(({label,count})=><div key={label} className="panel"><dt className="muted">{label}</dt><dd style={{margin:"4px 0 0",fontSize:"1.65rem",fontWeight:700}}>{count===null?"Nedostupno":count.toLocaleString("hr-HR")}</dd></div>)}</dl>
    <section aria-labelledby="operativni-trend" style={{marginTop:24}}>
   <h2 id="operativni-trend">Aktivnost u zadnjih 7 dana</h2>
   <p className="muted">Usporedba s prethodnih 7 dana (dva uzastopna razdoblja od 168 sati). Prikazani su zbrojevi, ne pojedinačne aktivnosti ni posjetitelji.</p>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:12}}>
    {periods.map(({label,recent,prior})=><section key={label} className="panel" style={{minWidth:0}}>
     <h3 style={{marginTop:0}}>{label}</h3>
     <dl style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:"6px 12px",marginBottom:0}}>
      <dt>Zadnjih 7 dana</dt><dd style={{margin:0,fontWeight:700}}>{number(recent)}</dd>
      <dt>Prethodnih 7 dana</dt><dd style={{margin:0}}>{number(prior)}</dd>
      <dt>Razlika</dt><dd style={{margin:0}}>{recent===null||prior===null?"Nedostupno":new Intl.NumberFormat("hr-HR",{signDisplay:"exceptZero"}).format(recent-prior)}</dd>
     </dl>
    </section>)}
   </div>
   {periods.every(p=>p.recent===0)&&<p className="muted">U zadnjih 7 dana nije zabilježena nova aktivnost za prikazane stavke.</p>}
  </section>
  <section className="panel" aria-labelledby="javni-promet" style={{marginTop:24}}>
   <h2 id="javni-promet">Promet na javnim stranicama</h2>
   <p className="muted">Broje se samo podržane javne rute. Jedinstvena sesija nije isto što i jedinstvena osoba.</p>
   <div className="grid2">
    <article><h3>Zadnjih 7 dana</h3><p>Pregledi: <strong>{number(traffic?.recentViews??null)}</strong></p><p>Jedinstvene sesije: <strong>{number(traffic?.recentSessions??null)}</strong></p></article>
    <article><h3>Prethodnih 7 dana</h3><p>Pregledi: <strong>{number(traffic?.priorViews??null)}</strong></p><p>Jedinstvene sesije: <strong>{number(traffic?.priorSessions??null)}</strong></p></article>
   </div>
   {traffic?.recentViews===0&&<p className="muted">U zadnjih 7 dana nema zabilježenih pregleda podržanih javnih stranica.</p>}
  </section>
  <section className="panel" aria-labelledby="dnevni-trend" style={{marginTop:24}}>
   <h2 id="dnevni-trend">Dnevni promet · 14 dana</h2>
   <p className="muted">Dani po hrvatskom vremenu; današnji dan još traje. Sesija se broji jednom po danu pa dnevne brojke nisu ukupan broj jedinstvenih sesija za razdoblje.</p>
   {!daily?<p role="status">Dnevne brojke trenutačno nisu dostupne.</p>:<>
    {daily.every(d=>d.pageviews===0)&&<p className="muted">U tih 14 dana nema zabilježenih pregleda podržanih javnih stranica.</p>}
    {busiestDays.length>0?<p className="notice" style={{margin:"12px 0"}}>
     <strong>{busiestDays.length===1?"Najviše pregleda u završenom danu":"Najviše pregleda · izjednačeni završeni dani"}</strong>
     {": "+number(busiestCount)+" · "}{busiestDays.map(d=><time dateTime={d.day} key={d.day} style={{display:"inline-block",marginRight:8}}>{dateLabel(d.day)}</time>)}
    </p>:daily.some(d=>d.pageviews>0)&&<p className="muted">Pregledi su zasad zabilježeni samo danas. Usporedba počinje nakon završetka dana.</p>}
    <div style={{overflowX:"auto"}}>
     <table style={{width:"100%",borderCollapse:"collapse",fontVariantNumeric:"tabular-nums"}}>
      <caption style={{textAlign:"left",paddingBottom:8}}>Pregledi i jedinstvene sesije po danu</caption>
      <thead><tr style={{textAlign:"left"}}><th scope="col">Datum</th><th scope="col">Pregledi</th><th scope="col">Sesije</th></tr></thead>
      <tbody>{daily.map(d=><tr key={d.day} style={{borderTop:"1px solid #d6e0d9"}}>
       <th scope="row" style={{textAlign:"left",padding:"7px 10px 7px 0"}}><time dateTime={d.day}>{dateLabel(d.day)}</time></th>
       {([d.pageviews,d.sessions] as const).map((count,index)=><td key={index} style={{padding:"7px 10px 7px 0",width:"36%"}}>
        <span>{number(count)}</span>
        {count>0&&<span aria-hidden="true" style={{display:"block",marginTop:3,height:4,width:`${(count/dailyMax)*100}%`,minWidth:3,borderRadius:4,background:index===0?"#166049":"#3978a8"}}/>}
       </td>)}
      </tr>)}</tbody>
     </table>
    </div>
   </>}
  </section>
  {unavailable&&<p role="status" className="muted">Dio brojki nije dostupan. Ponovno učitaj stranicu za novi pokušaj.</p>}
 </div></main>;
}
