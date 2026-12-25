"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

const splitList=(value:string)=>value.split(",").map(x=>x.trim()).filter(Boolean);
function normalizeWebsite(value:string):string|null{
 const trimmed=value.trim();if(!trimmed)return null;
 let parsed:URL;try{parsed=new URL(trimmed);}catch{throw new Error("Unesi valjanu web adresu, npr. https://primjer.hr.");}
 if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)throw new Error("Web adresa mora počinjati s http:// ili https:// i ne smije sadržavati korisničke podatke.");
 return parsed.toString();
}
export default function IzvodacProfil(){
 const [company,setCompany]=useState("");const [description,setDescription]=useState("");const [services,setServices]=useState("");const [areas,setAreas]=useState("");const [website,setWebsite]=useState("");const [phone,setPhone]=useState("");const [city,setCity]=useState("");const [message,setMessage]=useState("");const [emailConfirmed,setEmailConfirmed]=useState(false);const [busy,setBusy]=useState(true);const [saving,setSaving]=useState(false);
 useEffect(()=>{setEmailConfirmed(new URLSearchParams(window.location.search).get("potvrda")==="uspjeh");(async()=>{try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){location.href="/prijava";return;}const [{data:p,error:pe},{data:cp,error:ce}]=await Promise.all([db.from("profiles").select("role,phone,city").eq("id",user.id).single(),db.from("contractor_profiles").select("*").eq("user_id",user.id).maybeSingle()]);if(pe)throw pe;if(ce)throw ce;if(p.role!=="contractor"){location.href="/dashboard";return;}const primaryCity=p.city||cp?.service_areas?.[0]||"";setPhone(p.phone||"");setCity(primaryCity);setCompany(cp?.company_name||"");setDescription(cp?.description||"");setServices((cp?.services||[]).join(", "));setAreas((cp?.service_areas||[]).filter((value:string)=>value.trim().toLocaleLowerCase("hr-HR")!==primaryCity.trim().toLocaleLowerCase("hr-HR")).join(", "));setWebsite(cp?.website||"");}catch(e){setMessage(e instanceof Error?e.message:"Ne mogu učitati profil.");}finally{setBusy(false);}})();},[]);
 async function save(e:React.FormEvent){
  e.preventDefault();setSaving(true);setMessage("");
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const primaryCity=city.trim();if(!primaryCity||primaryCity.length>100)throw new Error("Unesi svoj matični grad.");
   const serviceList=splitList(services).slice(0,20);if(!serviceList.length)throw new Error("Unesi barem jednu uslugu.");
   const enteredAreas=splitList(areas);
   const areaMap=new Map<string,string>();
   [primaryCity,...enteredAreas].forEach(value=>{const clean=value.trim();if(clean)areaMap.set(clean.toLocaleLowerCase("hr-HR"),clean);});
   const areaList=Array.from(areaMap.values());
   if(areaList.length>30)throw new Error("Možeš navesti najviše 30 gradova/područja rada.");
   const safeWebsite=normalizeWebsite(website);
   const {error:profileError}=await db.from("profiles").update({phone:phone.trim()||null,city:primaryCity}).eq("id",user.id);if(profileError)throw profileError;
   const {error}=await db.from("contractor_profiles").upsert({user_id:user.id,company_name:company.trim(),description:description.trim()||null,services:serviceList,service_areas:areaList,website:safeWebsite},{onConflict:"user_id"});if(error)throw error;
   setAreas(areaList.slice(1).join(", "));setMessage("Profil izvođača je spremljen. Matični grad prikazuje se prvi, a ostali gradovi su dodani kao područja rada.");
  }catch(e){setMessage(e instanceof Error?e.message:"Ne mogu spremiti profil.");}
  finally{setSaving(false);}
 }
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">← Nadzorna ploča</Link></nav><header className="pagehead"><div className="eyebrow">Predstavi svoj posao</div><h1>Profil izvođača</h1><p className="muted">Matični grad prikazujemo prvi. Dodaj sve gradove u kojima tvoja tvrtka pruža usluge — možeš ih kasnije promijeniti.</p></header><div className="panel">{emailConfirmed&&<div className="notice" role="status" style={{marginBottom:18}}>E-mail adresa uspješno je potvrđena! Automatski si prijavljen u RENOVU. Dovrši ili provjeri svoj profil i spremi podatke.</div>}{busy?<p className="muted">Učitavam profil…</p>:<form className="form" onSubmit={save}>
  <div className="field"><label>Matični grad</label><input required maxLength={100} value={city} onChange={e=>setCity(e.target.value)} placeholder="Npr. Osijek"/></div>
  <div className="field"><label>Ostali gradovi i područja rada (odvoji zarezima)</label><input value={areas} onChange={e=>setAreas(e.target.value)} placeholder="Npr. Đakovo, Vukovar, Vinkovci"/><small className="muted">Matični grad automatski se dodaje na prvo mjesto. Možeš navesti do 30 gradova i područja.</small></div>
  <div className="field"><label>Naziv obrta ili tvrtke</label><input required minLength={2} maxLength={120} value={company} onChange={e=>setCompany(e.target.value)} placeholder="Npr. Adaptacije Vila"/></div>
  <div className="field"><label>Usluge (odvoji zarezima)</label><input required value={services} onChange={e=>setServices(e.target.value)} placeholder="Keramika, vodoinstalacije, adaptacije kupaonica"/></div>
  <div className="field"><label>Opiši svoj posao</label><textarea maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Iskustvo, način rada, specijalizacija…"/></div>
  <div className="field"><label>Telefon</label><input value={phone} onChange={e=>setPhone(e.target.value)} maxLength={40} placeholder="+385…"/></div>
  <div className="field"><label>Web stranica (nije obavezno)</label><input type="url" maxLength={255} value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://…"/></div>
  <button disabled={saving}>{saving?"Spremam…":"Spremi profil izvođača"}</button>{message&&<div className="notice" role="status">{message}</div>}
 </form>}</div></div></main>;
}
