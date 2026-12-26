"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {socialNext,socialProviders,type SocialProvider} from "@/lib/social-auth-routing";
import {createClient} from "@/lib/supabase/client";

const CITIES=["Zagreb","Split","Rijeka","Osijek","Zadar","Pula","Slavonski Brod","Karlovac","Varaždin","Šibenik","Dubrovnik","Sisak","Bjelovar","Vinkovci","Vukovar","Đakovo","Čakovec","Koprivnica","Požega","Virovitica","Gospić","Samobor","Velika Gorica","Zaprešić","Kaštela","Solin","Trogir","Makarska","Našice","Županja"];
const SERVICES=["Adaptacije i renovacije","Građevinski radovi","Rušenje i demontaža","Zidarski radovi","Knauf i suha gradnja","Soboslikarski i ličilački radovi","Keramičarski radovi","Parket i podne obloge","Vodoinstalacije","Elektroinstalacije","Grijanje i klimatizacija","Stolarija i namještaj po mjeri","Krovopokrivački radovi","Fasade i izolacija","PVC i ALU stolarija","Sobna i vanjska vrata","Kupaonice po sistemu ključ u ruke","Kuhinje i adaptacije kuhinja","Arhitektura i projektiranje","Dizajn interijera","Čišćenje nakon radova","Uređenje okućnice"];
const QUICK_SERVICES=["Adaptacije i renovacije","Keramičarski radovi","Vodoinstalacije","Elektroinstalacije"];
function normalizeChoice(text:string){
 return text.toLocaleLowerCase("hr-HR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").trim();
}
function CompactChoices({id,title,help,noun,items,quick=[],selected,onToggle}:{
 id:string;title:string;help:string;noun:"gradova"|"djelatnosti";items:string[];quick?:string[];selected:string[];onToggle:(value:string)=>void;
}){
 const [query,setQuery]=useState("");
 const [expanded,setExpanded]=useState(false);
 const normalized=normalizeChoice(query);
 const filtered=normalized?items.filter(item=>normalizeChoice(item).includes(normalized)):expanded?items:quick;
 const chosen=selected.filter(item=>items.includes(item));
 const actionLabel=noun==="gradova"?"Pretraži gradove":"Pretraži djelatnosti";
 return <fieldset className="compact-choices">
  <legend>{title}</legend>
  <p className="muted compact-help">{help}</p>
  <input id={id+"-search"} type="search" aria-label={actionLabel} placeholder={actionLabel+"…"} value={query} onChange={(e)=>setQuery(e.target.value)} onKeyDown={(e)=>{if(e.key==="Enter")e.preventDefault();}}/>
  {chosen.length>0&&<div className="chosen-options" aria-label="Odabrane opcije">{chosen.map(item=><button type="button" className="light compact-chip" key={item} onClick={()=>onToggle(item)} aria-label={"Ukloni "+item}>{item}<span aria-hidden="true">×</span></button>)}</div>}
  {normalized&&<p className="muted compact-count" role="status">{filtered.length?"Rezultata: "+filtered.length:"Nema rezultata. Pokušaj s drugim pojmom."}</p>}
  {filtered.length>0&&<div id={id+"-choices"} className="compact-list" role="group" aria-label={title} tabIndex={expanded||normalized?0:undefined}>
   {filtered.map(item=><label key={item} className={"compact-choice"+(selected.includes(item)?" is-selected":"")}><input type="checkbox" checked={selected.includes(item)} onChange={()=>onToggle(item)}/><span>{item}</span></label>)}
  </div>}
  {!normalized&&<button type="button" className="light compact-expand" aria-expanded={expanded} aria-controls={filtered.length>0?id+"-choices":undefined} onClick={()=>setExpanded(x=>!x)}>{expanded?"Sakrij cijeli popis":"Prikaži sve "+(noun==="gradova"?"gradove":"djelatnosti")+" ("+items.length+")"}</button>}
 </fieldset>;
}
function safeNext(value:string|null):string{
 if(!value||!value.startsWith("/")||value.startsWith("//")||value.includes("\\"))return "/dashboard";
 return value;
}
export default function Prijava(){
 const [mode,setMode]=useState("signup");const [role,setRole]=useState("client");
 const [providers,setProviders]=useState<SocialProvider[]>([]);
 useEffect(()=>{const controller=new AbortController();fetch("/api/auth/social-providers",{signal:controller.signal,cache:"no-store"}).then(response=>response.ok?response.json():null).then(data=>{if(Array.isArray(data?.providers))setProviders(socialProviders.filter(provider=>data.providers.includes(provider)));}).catch(()=>{});return ()=>controller.abort();},[]);
 const [name,setName]=useState("");const [company,setCompany]=useState("");const [phone,setPhone]=useState("");
 const [city,setCity]=useState("");const [citySearch,setCitySearch]=useState("");const [areas,setAreas]=useState<string[]>([]);
 const cityMatches=CITIES.filter(name=>normalizeChoice(name).includes(normalizeChoice(citySearch)));
 function changeCitySearch(query:string){setCitySearch(query);const key=normalizeChoice(query);const exact=CITIES.find(name=>normalizeChoice(name)===key);setCity(exact||"");}
 const [services,setServices]=useState<string[]>([]);
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");
 const [nextPath,setNextPath]=useState("/dashboard");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 useEffect(()=>{const params=new URLSearchParams(window.location.search);if(params.get("mode")==="login")setMode("login");if(params.get("role")==="contractor")setRole("contractor");if(params.get("role")==="client")setRole("client");setNextPath(safeNext(params.get("next")));if(params.get("greska")==="drustvena-prijava")setMessage("Prijava preko društvenog računa nije dovršena. Podaci o projektu ostaju; možeš ponovno pokušati ili se prijaviti e-mailom.");if(params.get("greska")==="potvrda")setMessage("Poveznicu za potvrdu nismo mogli otvoriti. Provjeri zadnji RENOVA e-mail ili se prijavi ako si već potvrdio račun.");},[]);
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
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/">← Početna</Link></nav><section className="auth"><div className="panel">{nextPath.split("?")[0]==="/novi-projekt"&&<div className="notice"><strong>Nastavljaš pripremu renovacije.</strong><p style={{margin:"4px 0 0"}}>Nakon prijave vratit ćeš se na svoj unos. <Link href={nextPath} style={{textDecoration:"underline"}}>Vrati se na pripremu projekta</Link></p></div>}<div className="eyebrow">Dobro došao u RENOVA</div><h1>{mode==="signup"?"Započni svoju priču.":mode==="forgot"?"Vrati pristup računu.":"Dobro nam došao natrag."}</h1>{mode!=="forgot"&&<div style={{display:"flex",gap:8,margin:"20px 0"}}><button type="button" className={mode==="signup"?"":"light"} onClick={()=>{setMode("signup");setMessage("");}}>Registracija</button><button type="button" className={mode==="login"?"":"light"} onClick={()=>{setMode("login");setMessage("");}}>Prijava</button></div>}{mode==="forgot"&&<p className="muted">Upiši e-mail adresu povezanu s računom. Poslat ćemo ti sigurnu poveznicu za novu lozinku.</p>}{mode!=="forgot"&&(mode==="login"||role==="client")&&providers.length>0&&<section aria-label="Prijava drugim računom" style={{margin:"12px 0 20px"}}>
 <p className="muted">{mode==="signup"?"Za klijente: nastavi s potvrđenim računom. Izvođači prvo ispunjavaju obrazac ispod.":"Ako već imaš povezan račun, prijavit ćeš se. Inače se može otvoriti klijentski račun. Za prvi račun izvođača koristi registraciju e-mailom."}</p>
 <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{providers.map(provider=><a key={provider} className="btn light" href={"/auth/social/start?provider="+provider+"&next="+encodeURIComponent(socialNext(nextPath))}>{provider==="google"?"Nastavi s Googleom":"Nastavi s Facebookom"}</a>)}</div>
 </section>}<form className="form" onSubmit={submit}>
 {mode==="signup"&&<><div className="field"><label htmlFor="signup-name">Ime i prezime</label><input id="signup-name" autoComplete="name" required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></div><div className="field"><label htmlFor="signup-role">Registracija kao</label><select id="signup-role" value={role} onChange={e=>setRole(e.target.value)}><option value="client">Klijent</option><option value="contractor">Izvođač</option></select></div>
 {role==="contractor"&&<><div className="field"><label htmlFor="signup-phone">Telefon</label><input id="signup-phone" type="tel" autoComplete="tel" required maxLength={40} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+385…"/></div><div className="field"><label htmlFor="signup-company">Naziv obrta ili tvrtke</label><input id="signup-company" autoComplete="organization" required maxLength={120} value={company} onChange={e=>setCompany(e.target.value)} placeholder="Npr. Adaptacije Horvat"/></div><div className="field"><label htmlFor="signup-city-search">Pretraži matični grad</label><input id="signup-city-search" type="search" autoComplete="off" placeholder="Npr. Osijek ili Đakovo" value={citySearch} aria-controls="signup-city" onChange={e=>changeCitySearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();if(cityMatches.length===1){setCity(cityMatches[0]);setCitySearch(cityMatches[0]);}}}}/><label htmlFor="signup-city">Matični grad</label><select id="signup-city" required value={city} aria-describedby="signup-city-results" onChange={e=>{setCity(e.target.value);setCitySearch("");}}><option value="">Odaberi grad…</option>{cityMatches.map(name=><option key={name} value={name}>{name}</option>)}</select><small id="signup-city-results" role="status">{city?"Odabrano: "+city:citySearch.trim()?cityMatches.length?cityMatches.length+" rezultata. Odaberi grad s popisa.":"Nema rezultata. Pokušaj s drugim nazivom.":"Upiši dio naziva ili odaberi grad s popisa."}</small></div><CompactChoices id="extra-cities" title="Dodatni gradovi" help="Neobavezno. Matični grad već je uključen." noun="gradova" items={CITIES.filter(x=>x!==city)} selected={areas} onToggle={(value)=>toggle(areas,value,setAreas)}/>
 <CompactChoices id="contractor-services" title="Djelatnosti" help="Odaberi barem jednu djelatnost. Možeš ih dodati više." noun="djelatnosti" items={SERVICES} quick={QUICK_SERVICES} selected={services} onToggle={(value)=>toggle(services,value,setServices)}/></>}
 </>}
 <div className="field"><label htmlFor="account-email">E-mail</label><input id="account-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></div>{mode!=="forgot"&&<div className="field"><label htmlFor="account-password">Lozinka</label><input id="account-password" type="password" autoComplete={mode==="signup"?"new-password":"current-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></div>}{mode==="login"&&<div style={{textAlign:"right",marginTop:-4}}><button type="button" className="light" style={{padding:"8px 12px",fontSize:13}} onClick={()=>{setMode("forgot");setMessage("");}}>Zaboravljena lozinka?</button></div>}<button disabled={busy}>{busy?"Samo trenutak…":mode==="signup"?"Izradi račun":mode==="forgot"?"Pošalji poveznicu":"Prijavi se"}</button>{mode==="forgot"&&<button type="button" className="light" onClick={()=>{setMode("login");setMessage("");}}>Natrag na prijavu</button>}{message&&<div className="notice" role="status">{message}</div>}</form></div></section></div>
 <style jsx global>{`
 .compact-choices{border:1px solid #dfe8df;border-radius:13px;margin:0;padding:10px 12px;min-width:0;background:#f8faf7}
 .compact-choices legend{font-weight:750;color:#234936;padding:0 6px}
 .compact-choices input[type=search]{width:100%;min-height:44px;font-size:16px}
 .compact-choices .compact-help,.compact-choices .compact-count{margin:0 0 7px;font-size:.86rem;line-height:1.45}
 .compact-choices .compact-count{margin:6px 0}
 .compact-choices .compact-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin:7px 0 2px;max-height:min(242px,38vh);overflow-y:auto;overscroll-behavior:contain}
 .compact-choices .compact-choice{display:flex;align-items:center;gap:8px;min-height:44px;border:1px solid #dce5dc;border-radius:8px;color:#234936;background:white;padding:6px 8px;min-width:0}
 .compact-choices .compact-choice span{overflow-wrap:normal;word-break:normal;hyphens:auto;font-size:.92rem;line-height:1.25}
 .compact-choices .compact-choice input{width:17px;height:17px;flex-shrink:0;accent-color:#24513d}
 .compact-choices .compact-choice.is-selected{background:#e8f1e4;border-color:#78998a}
 .compact-choices .compact-choice:focus-within,.compact-choices :is(button,input,[tabindex]):focus-visible{outline:2px solid #34764d;outline-offset:1px}
 .compact-choices .compact-expand{min-height:44px;margin-top:3px;padding:5px 8px;white-space:normal;text-align:left}
 .compact-choices .chosen-options{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
 .compact-choices .compact-chip{min-height:38px;display:inline-flex;align-items:center;gap:6px;padding:4px 8px;white-space:normal;text-align:left;font-size:.82rem}
 @media(max-width:500px){.compact-choices .compact-list{grid-template-columns:minmax(0,1fr)}}
 `}</style>
 </main>;
}
