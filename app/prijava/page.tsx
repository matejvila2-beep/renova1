"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

const CITIES=["Zagreb","Split","Rijeka","Osijek","Zadar","Pula","Slavonski Brod","Karlovac","Varaždin","Šibenik","Dubrovnik","Sisak","Bjelovar","Vinkovci","Vukovar","Đakovo","Čakovec","Koprivnica","Požega","Virovitica","Gospić","Samobor","Velika Gorica","Zaprešić","Kaštela","Solin","Trogir","Makarska","Našice","Županja"];
const SERVICES=["Adaptacije i renovacije","Građevinski radovi","Rušenje i demontaža","Zidarski radovi","Knauf i suha gradnja","Soboslikarski i ličilački radovi","Keramičarski radovi","Parket i podne obloge","Vodoinstalacije","Elektroinstalacije","Grijanje i klimatizacija","Stolarija i namještaj po mjeri","Krovopokrivački radovi","Fasade i izolacija","PVC i ALU stolarija","Sobna i vanjska vrata","Kupaonice po sistemu ključ u ruke","Kuhinje i adaptacije kuhinja","Arhitektura i projektiranje","Dizajn interijera","Čišćenje nakon radova","Uređenje okućnice"];
function safeNext(value:string|null):string{
 if(!value||!value.startsWith("/")||value.startsWith("//")||value.includes("\\"))return "/dashboard";
 return value;
}
export default function Prijava(){
 const [mode,setMode]=useState("signup");const [role,setRole]=useState("client");
 const [name,setName]=useState("");const [company,setCompany]=useState("");const [phone,setPhone]=useState("");
 const [city,setCity]=useState("");const [areas,setAreas]=useState<string[]>([]);
 const [services,setServices]=useState<string[]>([]);const [areaSearch,setAreaSearch]=useState("");const [serviceSearch,setServiceSearch]=useState("");
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");
 const [nextPath,setNextPath]=useState("/dashboard");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 useEffect(()=>{const params=new URLSearchParams(window.location.search);if(params.get("role")==="contractor")setRole("contractor");if(params.get("role")==="client")setRole("client");setNextPath(safeNext(params.get("next")));if(params.get("greska")==="potvrda")setMessage("Poveznicu za potvrdu nismo mogli otvoriti. Provjeri zadnji RENOVA e-mail ili se prijavi ako si već potvrdio račun.");},[]);
 function toggle(list:string[],value:string,setter:(value:string[])=>void){setter(list.includes(value)?list.filter(x=>x!==value):[...list,value]);}
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage("");
  try{
   const db=createClient();
   if(mode==="forgot"){
    const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/auth/callback?next="+encodeURIComponent("/reset-lozinke")});
    if(error)throw error;
    setMessage("Ako račun s tom adresom postoji, poslali smo poveznicu za postavljanje nove lozinke. Provjeri i neželjenu poštu.");
   }else if(mode==="signup"){
    if(role==="contractor"){
     if(!city)throw new Error("Odaberi matični grad.");
     if(!company.trim())throw new Error("Unesi naziv obrta ili tvrtke.");
     if(services.length===0)throw new Error("Odaberi barem jednu uslugu.");
    }
    const selectedAreas=role==="contractor"?Array.from(new Set([city,...areas])):[];
    const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name:name.trim(),role,city:city||null,company_name:company.trim(),phone:phone.trim(),services:role==="contractor"?services:[],service_areas:selectedAreas},emailRedirectTo:window.location.origin+"/auth/callback?next="+encodeURIComponent(nextPath)}});
    if(error){if(error.message.toLowerCase().includes("rate limit")||error.message.toLowerCase().includes("email rate"))throw new Error("Trenutačno je dosegnuto ograničenje slanja e-mailova. Pokušaj ponovno kasnije; potvrda nije poslana.");throw error;}
    if(!data.session&&data.user&&(!data.user.identities||data.user.identities.length===0))setMessage("Račun s ovom e-mail adresom već postoji. Pokušaj se prijaviti ili upotrijebi drugu adresu.");
    else if(data.session)window.location.href=nextPath;
    else setMessage(role==="contractor"?"Provjeri e-mail i potvrdi račun. Zatim možeš dovršiti profil izvođača. Ako poruke nema, pogledaj neželjenu poštu.":"Provjeri e-mail i potvrdi račun. Nakon potvrde možeš nastaviti tamo gdje si stao. Ako poruke nema, pogledaj neželjenu poštu.");
   }else{
    const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;
    if(nextPath.includes("select=")){const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",data.user.id).maybeSingle();if(profileError)throw profileError;if(profile?.role!=="contractor")throw new Error("Odabrani paket namijenjen je izvođačima. Ovaj račun nije registriran kao izvođač.");}
    window.location.href=nextPath;
   }
  }catch(e){setMessage(e instanceof Error?e.message:"Greška.");}finally{setBusy(false);}
 }
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/">← Početna</Link></nav><section className="auth"><div className="panel"><div className="eyebrow">Dobro došao u RENOVA</div><h1>{mode==="signup"?"Započni svoju priču.":mode==="forgot"?"Vrati pristup računu.":"Dobro nam došao natrag."}</h1>{mode!=="forgot"&&<div style={{display:"flex",gap:8,margin:"20px 0"}}><button type="button" className={mode==="signup"?"":"light"} onClick={()=>{setMode("signup");setMessage("");}}>Registracija</button><button type="button" className={mode==="login"?"":"light"} onClick={()=>{setMode("login");setMessage("");}}>Prijava</button></div>}{mode==="forgot"&&<p className="muted">Upiši e-mail adresu povezanu s računom. Poslat ćemo ti sigurnu poveznicu za novu lozinku.</p>}<form className="form" onSubmit={submit}>
 {mode==="signup"&&<><div className="field"><label htmlFor="signup-name">Ime i prezime</label><input id="signup-name" autoComplete="name" required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></div><div className="field"><label htmlFor="signup-role">Registracija kao</label><select id="signup-role" value={role} onChange={e=>setRole(e.target.value)}><option value="client">Klijent</option><option value="contractor">Izvođač</option></select></div>
 {role==="contractor"&&<><div className="field"><label htmlFor="signup-phone">Telefon</label><input id="signup-phone" type="tel" autoComplete="tel" required maxLength={40} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+385…"/></div><div className="field"><label htmlFor="signup-company">Naziv obrta ili tvrtke</label><input id="signup-company" autoComplete="organization" required maxLength={120} value={company} onChange={e=>setCompany(e.target.value)} placeholder="Npr. Adaptacije Horvat"/></div><div className="field"><label htmlFor="signup-city">Matični grad</label><select id="signup-city" required value={city} onChange={e=>setCity(e.target.value)}><option value="">Odaberi grad…</option>{CITIES.map(x=><option key={x} value={x}>{x}</option>)}</select></div><div className="field"><label>Ostali gradovi i područja rada</label><p className="muted" style={{margin:"4px 0 10px"}}>Odaberi dodatne gradove u kojima radiš. Matični grad već je uključen, pa dodatne lokacije nisu obavezne.</p><input type="search" value={areaSearch} onChange={e=>setAreaSearch(e.target.value)} placeholder="Pretraži gradove…" aria-label="Pretraži gradove"/><div className="contractor-choice-grid">{CITIES.filter(x=>x!==city&&x.toLocaleLowerCase("hr-HR").includes(areaSearch.trim().toLocaleLowerCase("hr-HR"))).map(x=><label className={"contractor-choice"+(areas.includes(x)?" is-selected":"")} key={x}><input type="checkbox" checked={areas.includes(x)} onChange={()=>toggle(areas,x,setAreas)}/><span>{x}</span></label>)}</div><small className="muted">{areas.length} odabranih područja</small></div><div className="field"><label>Koje usluge nudiš?</label><p className="muted" style={{margin:"4px 0 10px"}}>Odaberi sve vrste radova koje izvodiš — možeš označiti više usluga.</p><input type="search" value={serviceSearch} onChange={e=>setServiceSearch(e.target.value)} placeholder="Pretraži djelatnosti…" aria-label="Pretraži djelatnosti"/><div className="contractor-choice-grid">{SERVICES.filter(x=>x.toLocaleLowerCase("hr-HR").includes(serviceSearch.trim().toLocaleLowerCase("hr-HR"))).map(x=><label className={"contractor-choice"+(services.includes(x)?" is-selected":"")} key={x}><input type="checkbox" checked={services.includes(x)} onChange={()=>toggle(services,x,setServices)}/><span>{x}</span></label>)}</div><small className="muted">{services.length} odabranih usluga</small></div></>}
 </>}
 <div className="field"><label htmlFor="account-email">E-mail</label><input id="account-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></div>{mode!=="forgot"&&<div className="field"><label htmlFor="account-password">Lozinka</label><input id="account-password" type="password" autoComplete={mode==="signup"?"new-password":"current-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div>}{mode==="login"&&<div style={{textAlign:"right",marginTop:-4}}><button type="button" className="light" style={{padding:"8px 12px",fontSize:13}} onClick={()=>{setMode("forgot");setMessage("");}}>Zaboravljena lozinka?</button></div>}<button disabled={busy}>{busy?"Samo trenutak…":mode==="signup"?"Izradi račun":mode==="forgot"?"Pošalji poveznicu":"Prijavi se"}</button>{mode==="forgot"&&<button type="button" className="light" onClick={()=>{setMode("login");setMessage("");}}>Natrag na prijavu</button>}{message&&<div className="notice" role="status">{message}</div>}</form></div></section></div></main>;
}
