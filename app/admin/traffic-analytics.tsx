"use client";

import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Daily={day:string;pageviews:number;visitors:number};
type Row={path?:string;views?:number;host?:string;visits?:number;device?:string};
type Data={days:number;pageviews:number;visitors:number;today_pageviews:number;today_visitors:number;daily:Daily[];top_pages:Row[];top_referrers:Row[];devices:Row[]};
const empty:Data={days:30,pageviews:0,visitors:0,today_pageviews:0,today_visitors:0,daily:[],top_pages:[],top_referrers:[],devices:[]};

export default function TrafficAnalytics(){
 const [days,setDays]=useState(30),[data,setData]=useState<Data>(empty),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{
  let alive=true;setLoading(true);setError("");
  createClient().rpc("get_admin_site_analytics",{p_days:days}).then(({data,error})=>{
   if(!alive)return;
   if(error){setError(error.message);setData(empty);}else setData({...empty,...(data as Data)});
   setLoading(false);
  });
  return()=>{alive=false;};
 },[days]);
 const max=Math.max(1,...data.daily.map(d=>Number(d.pageviews)));
 const bars=data.daily.slice(-30);
 const label=(d:string)=>new Date(d+"T12:00:00").toLocaleDateString("hr-HR",{day:"2-digit",month:"2-digit"});
 return <section className="section">
  <div className="panel" style={{marginBottom:16}}>
   <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
    <div><div className="eyebrow">PROMET WEB STRANICE</div><h2 style={{margin:"8px 0 0"}}>Posjećenost RENOVA-e</h2><p className="muted">Anonimni prikazi stranica i jedinstvene sesije. Bez spremanja IP adresa ili osobnih profila.</p></div>
    <select aria-label="Razdoblje analitike" value={days} onChange={e=>setDays(Number(e.target.value))} style={{padding:12,borderRadius:10,border:"1px solid var(--line)"}}><option value={7}>Zadnjih 7 dana</option><option value={30}>Zadnjih 30 dana</option><option value={90}>Zadnjih 90 dana</option></select>
   </div>
   {error&&<p className="notice error" role="alert">Analitika nije dostupna: {error}</p>}
   {loading?<p className="muted">Učitavam podatke o posjećenosti…</p>:<>
    <div className="grid2" style={{marginTop:16}}>
     <div className="panel"><small className="muted">Pregledi stranica · danas</small><h2 style={{fontSize:32,margin:"6px 0"}}>{data.today_pageviews.toLocaleString("hr-HR")}</h2><small className="muted">{data.today_visitors.toLocaleString("hr-HR")} jedinstvenih sesija</small></div>
     <div className="panel"><small className="muted">Pregledi stranica · {days} dana</small><h2 style={{fontSize:32,margin:"6px 0"}}>{data.pageviews.toLocaleString("hr-HR")}</h2><small className="muted">{data.visitors.toLocaleString("hr-HR")} jedinstvenih sesija</small></div>
    </div>
    <h3 style={{marginTop:24}}>Promet po danima</h3>
    {bars.length?<div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:8,alignItems:"end",minHeight:190,paddingTop:12}}>
     {bars.map(d=><div key={d.day} title={label(d.day)+": "+d.pageviews+" pregleda / "+d.visitors+" sesija"} style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"end",height:180,gap:6,minWidth:0}}>
      <strong style={{fontSize:11}}>{d.pageviews}</strong><div style={{width:"100%",maxWidth:34,height:Math.max(4,Number(d.pageviews)/max*130),background:"var(--accent,#2563eb)",borderRadius:"6px 6px 2px 2px"}}/><small className="muted" style={{fontSize:10}}>{label(d.day)}</small>
     </div>)}
    </div>:<p className="muted">Još nema zabilježenih posjeta. Podaci se počinju prikupljati nakon objave ove verzije.</p>}
   </>}
  </div>
  {!loading&&<div className="grid2" style={{alignItems:"start"}}>
   <div className="panel"><h3>Najposjećenije stranice</h3>{data.top_pages.length?<div className="list">{data.top_pages.map(r=><div className="item" key={r.path}><span style={{overflowWrap:"anywhere"}}>{r.path}</span><strong>{r.views}</strong></div>)}</div>:<p className="muted">Nema podataka.</p>}</div>
   <div className="panel"><h3>Odakle dolaze posjetitelji</h3>{data.top_referrers.length?<div className="list">{data.top_referrers.map(r=><div className="item" key={r.host}><span>{r.host}</span><strong>{r.visits}</strong></div>)}</div>:<p className="muted">Nema vanjskih preporuka zabilježenih u ovom razdoblju.</p>}</div>
   <div className="panel"><h3>Uređaji</h3>{data.devices.length?<div className="list">{data.devices.map(r=><div className="item" key={r.device}><span>{{mobile:"Mobitel",tablet:"Tablet",desktop:"Računalo",unknown:"Nepoznato"}[r.device||"unknown"]}</span><strong>{r.views}</strong></div>)}</div>:<p className="muted">Nema podataka.</p>}</div>
   <div className="panel"><h3>Što broje ove metrike?</h3><p className="muted">Pregled stranice bilježi učitavanje jedne javne stranice. Jedinstvena sesija je anonimni identifikator koji vrijedi samo dok traje kartica preglednika; nije broj registriranih osoba.</p><p className="muted">Ne bilježimo IP adresu, e-mail, ime ni sadržaj obrazaca. Admin i prijavne stranice izuzete su iz praćenja.</p></div>
  </div>}
 </section>;
}
