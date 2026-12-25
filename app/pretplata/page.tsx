"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";

const plans = [
 {id:"free",name:"FREE",monthly:0,annual:0,description:"Za izvođače koji tek ulaze u RENOVA-u.",features:["Javni profil izvođača","Primanje upita za projekte","Slanje osnovnih ponuda","Osnovna komunikacija s klijentima"]},
 {id:"start",name:"START",monthly:4.99,annual:49.90,description:"Za male obrte koji žele raditi jednostavnije.",features:["Sve iz FREE paketa","RENOVA AI pomoćnik za ponude","Više fotografija radova","Osnovna statistika profila"]},
 {id:"pro",name:"PRO",monthly:9.99,annual:99.90,description:"Za aktivne izvođače koji žele više upita.",features:["Sve iz START paketa","Istaknut profil u imeniku","Napredna statistika","Napredni AI alati"]},
 {id:"business",name:"BUSINESS",monthly:19.99,annual:199.90,description:"Za tvrtke i timove koji rastu.",features:["Sve iz PRO paketa","Prioritetna vidljivost","Više članova tima","Napredna poslovna analitika"]}
];
const euro=(n:number)=>n.toLocaleString("hr-HR",{minimumFractionDigits:2,maximumFractionDigits:2});
const paidKeys=["start_month","start_year","pro_month","pro_year","business_month","business_year"];
// Paid subscriptions stay unavailable until production Stripe configuration is completed.
const paidPlansAvailable=false;
export default function Pretplata(){
 const [yearly,setYearly]=useState(false);
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 const [isLoggedIn,setIsLoggedIn]=useState(false);
 const autoStarted=useRef(false);
 useEffect(()=>{
  const db=createClient();
  void db.auth.getSession().then(({data})=>setIsLoggedIn(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setIsLoggedIn(!!session));
  const q=new URLSearchParams(window.location.search);
  if(q.get("checkout")==="success") setNotice("Plaćanje je završeno. Paket će biti aktivan čim RENOVA potvrdi Stripe webhook.");
  if(q.get("checkout")==="cancel") setNotice("Plaćanje je otkazano. Nije izvršena naplata.");
  const selected=q.get("select");
  if(selected&&paidKeys.includes(selected)&&!autoStarted.current){
   autoStarted.current=true;
   const [plan,interval]=selected.split("_");
   void choosePlan(plan,interval as "month"|"year");
  }
  return ()=>subscription.unsubscribe();
 },[]);
 async function choosePlan(planId:string,intervalOverride?:"month"|"year"){
  const interval=intervalOverride||(yearly?"year":"month");
  if(planId!=="free"&&!paidPlansAvailable){setNotice("Plaćeni paketi uskoro stižu. Trenutačno možeš odmah otvoriti besplatni RENOVA račun.");return;}
  if(planId==="free"){
   try{
    const db=createClient();
    const {data:{session}}=await db.auth.getSession();
    if(!session){window.location.href="/prijava?role=contractor&next=%2Fdashboard";return;}
    const {data:{user}}=await db.auth.getUser();
    const {data:profile,error}=await db.from("profiles").select("role").eq("id",user?.id||"").maybeSingle();
    if(error)throw error;
    if(profile?.role!=="contractor"){setNotice("Besplatni izvođački paket dostupan je računima registriranima kao izvođač.");return;}
    window.location.href="/dashboard";
   }catch(e){setNotice(e instanceof Error?e.message:"Ne mogu aktivirati besplatni paket.");}
   return;
  }
  setBusy(planId);setNotice("");
  try{
   const db=createClient();
   const {data:{session}}=await db.auth.getSession();
   const priceKey=planId+"_"+interval;
   if(!session){window.location.href="/prijava?role=contractor&next="+encodeURIComponent("/pretplata?select="+priceKey);return;}
   const {data:{user}}=await db.auth.getUser();
   const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",user?.id||"").maybeSingle();
   if(profileError)throw profileError;
   if(profile?.role!=="contractor")throw new Error("Plaćeni paketi dostupni su samo izvođačima. Prijavi se s izvođačkim računom.");
   const response=await fetch("/api/billing/checkout",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({priceKey})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||!result.url)throw new Error(result.error||"Nije moguće otvoriti Stripe naplatu.");
   window.location.href=result.url;
  }catch(e){setNotice(e instanceof Error?e.message:"Dogodila se greška pri pokretanju naplate.");}
  finally{setBusy("");}
 }
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><div className="navlinks">{isLoggedIn?<Link className="btn light" href="/dashboard">Moj račun</Link>:<Link className="btn light" href="/prijava">Prijava</Link>}</div></nav>
  <header className="pagehead" style={{textAlign:"center",maxWidth:760,margin:"48px auto 28px"}}><div className="eyebrow">Jednostavno i pristupačno</div><h1>Rast poslovanja bez velikih troškova.</h1><p className="muted">Odaberi paket koji odgovara tvom obrtu. Klijenti RENOVA-u koriste potpuno besplatno.</p>
   <div style={{display:"inline-flex",gap:8,alignItems:"center",padding:6,border:"1px solid var(--line,#ddd)",borderRadius:999,marginTop:16}}>
    <button type="button" className={!yearly?"btn":"btn light"} onClick={()=>setYearly(false)}>Mjesečno</button><button type="button" className={yearly?"btn":"btn light"} onClick={()=>setYearly(true)}>Godišnje · 2 mj. gratis</button>
   </div>
  </header>
  {notice&&<div className="notice" role="status" style={{maxWidth:850,margin:"0 auto 20px"}}>{notice}</div>}
  <section className="cards" style={{alignItems:"stretch"}}>
   {plans.map((p,i)=><article className="card" key={p.id} style={{display:"flex",flexDirection:"column",border:i===2?"2px solid #b8d64b":undefined}}>
    <div className="num">{p.name}</div><h2 style={{fontSize:34,margin:"12px 0 4px"}}>{yearly?(p.annual===0?"0 €":euro(p.annual)+" €"):(p.monthly===0?"0 €":euro(p.monthly)+" €")} </h2><p className="muted" style={{marginTop:0}}>{yearly?(p.annual===0?"zauvijek besplatno":"godišnje · "+euro(p.annual/12)+" €/mj. u prosjeku"):"mjesečno"}</p><p>{p.description}</p><ul style={{paddingLeft:20,lineHeight:1.9,flex:1}}>{p.features.map(f=><li key={f}>{f}</li>)}</ul>
    <button type="button" className={i===2?"btn lime":"btn light"} disabled={busy!==""||(p.id!=="free"&&!paidPlansAvailable)} onClick={()=>void choosePlan(p.id)}>{busy===p.id?"Otvaram sigurnu naplatu…":p.id==="free"?"Započni besplatno ↗":"Uskoro dostupno"}</button>
   </article>)}
  </section>
  <section className="section"><div className="band"><div><div className="eyebrow" style={{color:"#d8f36a"}}>Bez sitnih slova</div><h2>Prvo izgradi posao. Paket odaberi kad ti zatreba.</h2><p>Besplatni paket aktivira se pri registraciji izvođača. Plaćeni paket aktivira se nakon potvrde uspješnog plaćanja.</p></div><Link className="btn lime" href="/prijava?role=contractor">Otvori RENOVA račun ↗</Link></div></section>
  <p className="muted" style={{fontSize:13,textAlign:"center",marginTop:24}}>Plaćeni paketi uskoro stižu. Online naplata još nije aktivirana. Prikazane cijene su planirane konačne cijene; pretplate će biti dostupne nakon aktivacije naplate.</p>
 </div></main>;
}
