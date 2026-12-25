"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

export default function KlijentskaPretplata(){
 const [loading,setLoading]=useState(true);
 const [plan,setPlan]=useState("free");
 const [status,setStatus]=useState("free");
 const [notice,setNotice]=useState("");
 useEffect(()=>{(async()=>{try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){window.location.href="/prijava?role=client&next=%2Fpretplata%2Fklijenti";return;}const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();if(profileError)throw profileError;if(profile?.role!=="client"){window.location.href="/pretplata";return;}const {data:sub,error}=await db.from("client_subscriptions").select("plan,status,current_period_end,cancel_at_period_end").eq("client_id",user.id).maybeSingle();if(error&&!["42P01","PGRST205","PGRST200"].includes(error.code||""))throw error;if(sub){setPlan(sub.plan);setStatus(sub.status);}else{setNotice("Tvoj klijentski FREE paket prikazat će se čim se aktivira nadogradnja pretplata.");}}catch(e){setNotice(e instanceof Error?e.message:"Ne mogu učitati paket.");}finally{setLoading(false);}})();},[]);
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">← Nadzorna ploča</Link></nav>
  <header className="pagehead" style={{maxWidth:800,margin:"42px auto 28px",textAlign:"center"}}><div className="eyebrow">RENOVA ZA KLIJENTE</div><h1>Više kontrole nad svakom renovacijom.</h1><p className="muted">Klijentski paketi osmišljeni su za planiranje troškova, provjeru ponuda i praćenje radova. Osnovno korištenje RENOVE ostaje besplatno.</p></header>
  {notice&&<div className="notice" role="status">{notice}</div>}
  <section className="panel" style={{maxWidth:760,margin:"0 auto 24px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:18,flexWrap:"wrap"}}><div><div className="eyebrow">TRENUTAČNI PAKET</div><h2 style={{margin:"5px 0"}}>{loading?"Učitavam…":plan.toUpperCase()}</h2><p className="muted" style={{margin:0}}>Status: {status==="active"?"Aktivan":status==="trialing"?"Probno razdoblje":status==="past_due"?"Potrebna uplata":status==="canceled"?"Otkazan":"Besplatni paket"}</p></div><span className="pill">Klijentski račun</span></section>
  <section className="cards" style={{alignItems:"stretch"}}>
   <article className="card" style={{display:"flex",flexDirection:"column"}}><div className="num">FREE · 0 €</div><h2 style={{fontSize:30}}>Osnovni paket</h2><p className="muted">Za svakoga tko planira renovaciju.</p><ul style={{paddingLeft:20,lineHeight:1.9,flex:1}}><li>Izrada i vođenje projekata</li><li>Pronalazak izvođača prema gradu i području rada</li><li>Primanje i usporedba ponuda</li><li>Razgovor s odabranim izvođačem</li><li>Osnovni pregled troškova i rokova</li><li>Praćenje napretka i dogovora</li></ul><span className="pill">Uvijek besplatno</span></article>
   <article className="card" style={{display:"flex",flexDirection:"column",border:"2px solid #b8d64b"}}><div className="num">PLUS · PREMIUM ALATI</div><h2 style={{fontSize:30}}>RENOVA PLUS</h2><p className="muted">Za veće projekte i korisnike koji žele detaljniju kontrolu.</p><ul style={{paddingLeft:20,lineHeight:1.9,flex:1}}><li>Napredna AI analiza više ponuda i troškovnika</li><li>Detaljnija usporedba stavki, PDV-a i mogućih skrivenih troškova</li><li>Napredne procjene trajanja po fazama</li><li>Prošireni PDF izvještaji za dijeljenje i arhivu</li><li>Više spremljenih scenarija budžeta</li><li>Prioritetna podrška za korištenje platforme</li></ul><span className="pill">U pripremi · bez naplate</span><p className="muted" style={{fontSize:12}}>Cijena, ograničenja i točan opseg PLUS paketa bit će objavljeni prije aktivacije. Neće biti naplate bez jasne potvrde i prikaza uvjeta.</p></article>
  </section>
  <section className="section"><div className="band"><div><div className="eyebrow" style={{color:"#d8f36a"}}>JASNO I POŠTENO</div><h2>Ti odlučuješ kada i za što plaćaš.</h2><p>Osnovno traženje izvođača i vođenje projekta ostaje dostupno bez pretplate. Dodatni alati bit će zasebno označeni i aktivirani tek nakon što budu spremni.</p></div><Link className="btn lime" href="/dashboard">Natrag na projekt ↗</Link></div></section>
 </div></main>;
}
