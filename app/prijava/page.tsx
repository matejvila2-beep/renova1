"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

function safeNext(value:string|null):string{
 if(!value||!value.startsWith("/")||value.startsWith("//")||value.includes("\\"))return "/dashboard";
 return value;
}
export default function Prijava(){
 const [mode,setMode]=useState("signup");
 const [role,setRole]=useState("client");
 const [name,setName]=useState("");
 const [city,setCity]=useState("");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [nextPath,setNextPath]=useState("/dashboard");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  if(params.get("role")==="contractor")setRole("contractor");
  if(params.get("role")==="client")setRole("client");
  setNextPath(safeNext(params.get("next")));
 },[]);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage("");
  try{
   const db=createClient();
   if(mode==="signup"){
    if(role==="contractor"&&!city.trim())throw new Error("Unesi matični grad svog obrta ili tvrtke.");
    if(city.trim().length>100)throw new Error("Naziv grada može imati najviše 100 znakova.");
    const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name:name.trim(),role,city:city.trim()||null},emailRedirectTo:window.location.origin+"/auth/callback?next="+encodeURIComponent(nextPath)}});
    if(error){
     if(error.message.toLowerCase().includes("rate limit")||error.message.toLowerCase().includes("email rate"))throw new Error("Trenutačno je dosegnuto ograničenje slanja e-mailova. Pokušaj ponovno kasnije; potvrda nije poslana.");
     throw error;
    }
    if(!data.session&&data.user&&(!data.user.identities||data.user.identities.length===0)){
     setMessage("Račun s ovom e-mail adresom već postoji. Pokušaj se prijaviti ili upotrijebi drugu adresu.");
    }else if(data.session){
     window.location.href=nextPath;
    }else{
     setMessage("Račun je izrađen. Za dovršetak registracije potvrdi e-mail poruku; nakon potvrde vratit ćemo te u RENOVA-u.");
    }
   }else{
    const {data,error}=await db.auth.signInWithPassword({email,password});
    if(error)throw error;
    if(nextPath.includes("select=")){
     const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",data.user.id).maybeSingle();
     if(profileError)throw profileError;
     if(profile?.role!=="contractor")throw new Error("Odabrani paket namijenjen je izvođačima. Ovaj račun nije registriran kao izvođač.");
    }
    window.location.href=nextPath;
   }
  }catch(e){setMessage(e instanceof Error?e.message:"Greška.");}
  finally{setBusy(false);}
 }
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/">← Početna</Link></nav><section className="auth"><div className="panel"><div className="eyebrow">Dobro došao u RENOVA</div><h1>{mode==="signup"?"Započni svoju priču.":"Dobro nam došao natrag."}</h1><div style={{display:"flex",gap:8,margin:"20px 0"}}><button type="button" className={mode==="signup"?"":"light"} onClick={()=>setMode("signup")}>Registracija</button><button type="button" className={mode==="login"?"":"light"} onClick={()=>setMode("login")}>Prijava</button></div><form className="form" onSubmit={submit}>
  {mode==="signup"&&<><div className="field"><label>Ime i prezime</label><input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></div><div className="field"><label>Registracija kao</label><select value={role} onChange={e=>setRole(e.target.value)}><option value="client">Klijent</option><option value="contractor">Izvođač</option></select></div>{role==="contractor"&&<div className="field"><label>Matični grad</label><input required maxLength={100} value={city} onChange={e=>setCity(e.target.value)} placeholder="Npr. Osijek"/></div>}</>}
  <div className="field"><label>E-mail</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></div><div className="field"><label>Lozinka</label><input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div><button disabled={busy}>{busy?"Samo trenutak…":mode==="signup"?"Izradi račun":"Prijavi se"}</button>{message&&<div className="notice" role="status">{message}</div>}</form></div></section></div></main>;
}
