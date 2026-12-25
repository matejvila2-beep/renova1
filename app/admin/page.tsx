"use client";

import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import TrafficAnalytics from "./traffic-analytics";

type Profile={id:string;role:string;full_name:string|null;city:string|null;created_at:string};
type Project={id:string;title:string;city:string|null;status:string;client_id:string;created_at:string};
type ContractorProfile={user_id:string;company_name:string|null;verified_at:string|null;service_areas:string[]|null};
type Quote={id:string;project_id:string;contractor_id:string;total_eur:number;status:string;created_at:string};
type Subscription={contractor_id:string;plan:string;status:string;billing_interval:string|null;current_period_end:string|null};
type VerificationRequest={id:string;contractor_id:string;legal_business_name:string;registration_url:string|null;contact_phone:string;message:string;status:"pending"|"approved"|"rejected";admin_note:string|null;created_at:string};
type Source={id:string;source_name:string;active:boolean;last_checked_at:string|null;last_http_status:number|null;changed_since_last_check:boolean;last_error:string|null};
type Metrics={profiles:number;clients:number;contractors:number;admins:number;projects:number;activeProjects:number;quotes:number;sentQuotes:number;acceptedQuotes:number;subscriptions:number;activeSubscriptions:number;benchmarks:number;activeSources:number;newProfiles:number;newProjects:number;newQuotes:number};
const emptyMetrics:Metrics={profiles:0,clients:0,contractors:0,admins:0,projects:0,activeProjects:0,quotes:0,sentQuotes:0,acceptedQuotes:0,subscriptions:0,activeSubscriptions:0,benchmarks:0,activeSources:0,newProfiles:0,newProjects:0,newQuotes:0};

export default function Admin(){
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[error,setError]=useState(""),[allowed,setAllowed]=useState(false);
 const [profiles,setProfiles]=useState<Profile[]>([]),[projects,setProjects]=useState<Project[]>([]),[quotes,setQuotes]=useState<Quote[]>([]),[subscriptions,setSubscriptions]=useState<Subscription[]>([]),[sources,setSources]=useState<Source[]>([]),[contractorProfiles,setContractorProfiles]=useState<ContractorProfile[]>([]),[verificationRequests,setVerificationRequests]=useState<VerificationRequest[]>([]),[reviewing,setReviewing]=useState<string|null>(null);
 const [metrics,setMetrics]=useState<Metrics>(emptyMetrics),[query,setQuery]=useState(""),[tab,setTab]=useState("overview"),[lastUpdated,setLastUpdated]=useState<string|null>(null);
 const load=useCallback(async(initial=false)=>{
  if(initial)setLoading(true);else setRefreshing(true);
  setError("");
  try{
   const db=createClient();
   const {data:{user},error:authError}=await db.auth.getUser();
   if(authError)throw authError;
   if(!user){location.href="/prijava";return;}
   const {data:me,error:meError}=await db.from("profiles").select("role").eq("id",user.id).single();
   if(meError)throw meError;
   if(me?.role!=="admin"){setAllowed(false);return;}
   setAllowed(true);
   const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
   const count=(table:string,filters?:(q:any)=>any)=>{let q=db.from(table).select("id",{count:"exact",head:true});return filters?filters(q):q;};
   const requests=[
    db.from("profiles").select("id,role,full_name,city,created_at").order("created_at",{ascending:false}).limit(250),
    db.from("projects").select("id,title,city,status,client_id,created_at").order("created_at",{ascending:false}).limit(250),
    db.from("quotes").select("id,project_id,contractor_id,total_eur,status,created_at").order("created_at",{ascending:false}).limit(250),
    db.from("contractor_subscriptions").select("contractor_id,plan,status,billing_interval,current_period_end").order("updated_at",{ascending:false}).limit(250),
    db.from("price_sources").select("id,source_name,active,last_checked_at,last_http_status,changed_since_last_check,last_error").order("source_name").limit(250),
    count("profiles"),count("profiles",q=>q.eq("role","client")),count("profiles",q=>q.eq("role","contractor")),count("profiles",q=>q.eq("role","admin")),
    count("projects"),count("projects",q=>q.in("status",["open","in_progress"])),
    count("quotes"),count("quotes",q=>q.eq("status","sent")),count("quotes",q=>q.eq("status","accepted")),
    count("contractor_subscriptions"),count("contractor_subscriptions",q=>q.in("status",["active","trialing"])),
    count("price_benchmarks",q=>q.eq("is_active",true)),count("price_sources",q=>q.eq("active",true)),
    count("profiles",q=>q.gte("created_at",monthStart.toISOString())),
    count("projects",q=>q.gte("created_at",monthStart.toISOString())),
    count("quotes",q=>q.gte("created_at",monthStart.toISOString()))
   ] as const;
   const result=await Promise.all(requests);
   for(const item of result)if(item.error)throw item.error;
   const [p,pr,q,s,src,allP,clients,contractors,admins,allPr,activePr,allQ,sentQ,acceptedQ,allS,activeS,benchmarks,activeSources,newUsers,newProjects,newQuotes]=result as any[];
   const {data:cp,error:cpError}=await db.from("contractor_profiles").select("user_id,company_name,verified_at,service_areas").order("created_at",{ascending:false}).limit(250);
   if(cpError)throw cpError;
   const {data:verificationRows,error:verificationError}=await db.from("contractor_verification_requests").select("id,contractor_id,legal_business_name,registration_url,contact_phone,message,status,admin_note,created_at").order("created_at",{ascending:false}).limit(250);if(verificationError&&verificationError.code!=="42P01")throw verificationError;
   setProfiles(p.data||[]);setProjects(pr.data||[]);setQuotes(q.data||[]);setSubscriptions(s.data||[]);setSources(src.data||[]);setContractorProfiles(cp||[]);setVerificationRequests((verificationRows||[]) as VerificationRequest[]);
   setMetrics({profiles:allP.count||0,clients:clients.count||0,contractors:contractors.count||0,admins:admins.count||0,projects:allPr.count||0,activeProjects:activePr.count||0,quotes:allQ.count||0,sentQuotes:sentQ.count||0,acceptedQuotes:acceptedQ.count||0,subscriptions:allS.count||0,activeSubscriptions:activeS.count||0,benchmarks:benchmarks.count||0,activeSources:activeSources.count||0,newProfiles:newUsers.count||0,newProjects:newProjects.count||0,newQuotes:newQuotes.count||0});
   setLastUpdated(new Date().toISOString());
  }catch(e){setError(e instanceof Error?e.message:"Greška pri učitavanju admin panela.");}
  finally{setLoading(false);setRefreshing(false);}
 },[]);
 useEffect(()=>{void load(true);},[load]);
 const filteredProfiles=useMemo(()=>profiles.filter(p=>[p.full_name,p.city,p.role,p.id].some(v=>String(v||"").toLowerCase().includes(query.toLowerCase()))),[profiles,query]);
 const filteredProjects=useMemo(()=>projects.filter(p=>[p.title,p.city,p.status,p.id].some(v=>String(v||"").toLowerCase().includes(query.toLowerCase()))),[projects,query]);
 const filteredQuotes=useMemo(()=>quotes.filter(q=>[q.status,q.project_id,q.contractor_id].some(v=>String(v||"").toLowerCase().includes(query.toLowerCase()))),[quotes,query]);
 const filteredSubscriptions=useMemo(()=>subscriptions.filter(s=>[s.plan,s.status,s.contractor_id].some(v=>String(v||"").toLowerCase().includes(query.toLowerCase()))),[subscriptions,query]);
 const money=(v:number)=>Number(v||0).toLocaleString("hr-HR",{maximumFractionDigits:2})+" €";
 const date=(v:string|null)=>v?new Date(v).toLocaleString("hr-HR"):"—";
 const role=(v:string)=>({admin:"Administrator",contractor:"Izvođač",client:"Klijent"} as Record<string,string>)[v]||v;
 const status=(v:string)=>({draft:"Nacrt",open:"Otvoren",quoted:"Ponuda zaprimljena",in_progress:"U tijeku",completed:"Završen",cancelled:"Otkazan",sent:"Poslana",accepted:"Prihvaćena",rejected:"Odbijena",active:"Aktivna",trialing:"Probno razdoblje",past_due:"Plaćanje kasni",canceled:"Otkazana",free:"Besplatno"} as Record<string,string>)[v]||v;
 async function reviewVerification(request:VerificationRequest,nextStatus:"approved"|"rejected"){const note=nextStatus==="rejected"?window.prompt("Razlog odbijanja (obavezno, vidjet će ga izvođač):",""):null;if(nextStatus==="rejected"&&!note?.trim())return;setReviewing(request.id);setError("");try{const {error}=await createClient().from("contractor_verification_requests").update({status:nextStatus,admin_note:note?.trim()||null,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",request.id);if(error)throw error;setVerificationRequests(items=>items.map(item=>item.id===request.id?{...item,status:nextStatus,admin_note:note?.trim()||null}:item));setContractorProfiles(items=>items.map(item=>item.user_id===request.contractor_id?{...item,verified_at:nextStatus==="approved"?new Date().toISOString():null}:item));}catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti odluku o verifikaciji.");}finally{setReviewing(null);}}
 async function logout(){const db=createClient();await db.auth.signOut();location.href="/";}
 if(loading)return <main className="page"><div className="wrap"><p>Učitavam admin panel…</p></div></main>;
 if(!allowed)return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">Nadzorna ploča</Link></nav><section className="panel"><h1>Pristup nije dopušten</h1><p className="muted">Ovaj dio platforme dostupan je samo administratorima RENOVA-e.</p><Link className="btn" href="/dashboard">Natrag na nadzornu ploču</Link></section></div></main>;
 const needsAttention=sources.filter(s=>s.active&&(s.changed_since_last_check||!!s.last_error||(s.last_http_status!==null&&s.last_http_status>=400)));
 const projectStatuses=Object.entries(projects.reduce((acc,p)=>({...acc,[p.status]:(acc[p.status]||0)+1}),{} as Record<string,number>));
 const quoteStatuses=Object.entries(quotes.reduce((acc,q)=>({...acc,[q.status]:(acc[q.status]||0)+1}),{} as Record<string,number>));
 const tabs=[["overview","Pregled"],["traffic","Posjećenost"],["users","Korisnici"],["projects","Projekti"],["quotes","Ponude"],["subscriptions","Pretplate"],["verification","Verifikacije"],["sources","Izvori cijena"]];
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><Link className="btn light" href="/dashboard">Korisnički panel</Link><Link className="btn light" href="/admin/cijene">Tržišni podaci</Link><button className="light" onClick={()=>void load(false)} disabled={refreshing}>{refreshing?"Osvježavam…":"↻ Osvježi"}</button><button className="light" onClick={logout}>Odjava</button></div></nav>
  <header className="pagehead"><div className="eyebrow">RENOVA · KONTROLNI CENTAR</div><h1>Admin board</h1><p className="muted">Operativni pregled korisnika, projekata, ponuda, pretplata i izvora podataka.</p><small className="muted">Zadnje osvježeno: {date(lastUpdated)}</small></header>
  {error&&<div className="notice error" role="alert">{error}</div>}
  <div className="grid3" style={{marginBottom:16}}>
   <div className="panel"><div className="eyebrow">Korisnici</div><h2>{metrics.profiles}</h2><p className="muted">{metrics.clients} klijenata · {metrics.contractors} izvođača · {metrics.admins} admina</p><small className="muted">Novi ovaj mjesec: {metrics.newProfiles}</small></div>
   <div className="panel"><div className="eyebrow">Projekti</div><h2>{metrics.projects}</h2><p className="muted">{metrics.activeProjects} otvorenih ili u tijeku</p><small className="muted">Novi ovaj mjesec: {metrics.newProjects} · prikaz zadnjih {projects.length}</small></div>
   <div className="panel"><div className="eyebrow">Ponude</div><h2>{metrics.quotes}</h2><p className="muted">{metrics.sentQuotes} čeka odgovor · {metrics.acceptedQuotes} prihvaćenih</p><small className="muted">Novi ovaj mjesec: {metrics.newQuotes} · prikaz zadnjih {quotes.length}</small></div>
   <div className="panel"><div className="eyebrow">Pretplate</div><h2>{metrics.activeSubscriptions}</h2><p className="muted">Aktivne ili probne · {metrics.subscriptions} ukupno</p></div>
   <div className="panel"><div className="eyebrow">Cjenik</div><h2>{metrics.benchmarks}</h2><p className="muted">Aktivnih referentnih stavki</p></div>
   <div className="panel"><div className="eyebrow">Izvori cijena</div><h2>{metrics.activeSources}</h2><p className="muted">{needsAttention.length} traži provjeru administratora</p></div>
  </div>
  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:18}}>{tabs.map(([key,label])=><button key={key} className={tab===key?"btn":"light"} onClick={()=>{setTab(key);setQuery("");}}>{label}</button>)}</div>
  {tab!=="overview"&&<input aria-label="Pretraži prikaz" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Pretraži po imenu, gradu, statusu ili ID-u…" style={{width:"100%",marginBottom:16,minHeight:48,border:"1px solid var(--line)",borderRadius:12,padding:"12px 14px",background:"#fff"}}/>}
  {tab==="overview"&&<div className="grid2" style={{alignItems:"start"}}>
   <section className="panel"><div className="eyebrow">Operativni pregled</div><h2 style={{marginTop:8}}>Status platforme</h2><div className="list" style={{marginTop:16}}><div className="item"><div><strong>Projekti u tijeku</strong><p className="muted">Otvoreni ili aktivni projekti</p></div><strong>{metrics.activeProjects} / {metrics.projects}</strong></div><div className="item"><div><strong>Ponude na čekanju</strong><p className="muted">Ponude poslane klijentima</p></div><strong>{metrics.sentQuotes}</strong></div><div className="item"><div><strong>Prihvaćene ponude</strong><p className="muted">Dogovoreni radovi</p></div><strong>{metrics.acceptedQuotes}</strong></div><div className="item"><div><strong>Aktivne pretplate</strong><p className="muted">Aktivne i probne</p></div><strong>{metrics.activeSubscriptions}</strong></div></div></section>
   <section className="panel"><div className="eyebrow">Upozorenja</div><h2 style={{marginTop:8}}>Što traži pažnju</h2>{needsAttention.length? <div className="list" style={{marginTop:16}}>{needsAttention.slice(0,6).map(s=><div className="item" key={s.id}><div style={{minWidth:0}}><strong>{s.source_name}</strong><p className="muted">{s.changed_since_last_check?"Sadržaj se promijenio":s.last_error||("HTTP "+s.last_http_status)}</p></div><Link className="btn light" href="/admin/cijene">Pregledaj</Link></div>)}</div>:<p className="muted" style={{marginTop:16}}>Nema prijavljenih problema s izvorima cijena.</p>}<p className="muted" style={{fontSize:12}}>Izvori se provjeravaju automatski jednom dnevno. Promjene cijena uvijek zahtijevaju ručnu potvrdu.</p></section>
   <section className="panel"><div className="eyebrow">Pipeline projekata</div><h2 style={{marginTop:8}}>Statusi projekata</h2>{projectStatuses.length?<div className="list" style={{marginTop:16}}>{projectStatuses.map(([s,n])=><div className="item" key={s}><span>{status(s)}</span><strong>{n}</strong></div>)}</div>:<p className="muted">Još nema projekata.</p>}</section>
   <section className="panel"><div className="eyebrow">Pipeline ponuda</div><h2 style={{marginTop:8}}>Statusi ponuda</h2>{quoteStatuses.length?<div className="list" style={{marginTop:16}}>{quoteStatuses.map(([s,n])=><div className="item" key={s}><span>{status(s)}</span><strong>{n}</strong></div>)}</div>:<p className="muted">Još nema ponuda.</p>}</section>
   <section className="panel" style={{gridColumn:"1 / -1"}}><div className="eyebrow">Brzi pristup</div><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}><Link className="btn" href="/admin/cijene">Nadzor izvora cijena →</Link><Link className="btn light" href="/kalkulator">Kalkulator</Link><Link className="btn light" href="/izvodaci">Imenik izvođača</Link><Link className="btn light" href="/dashboard">Korisnički prikaz</Link></div></section>
  </div>}
  {tab==="verification"&&<section className="panel"><div className="eyebrow">RUČNA PROVJERA</div><h2>Zahtjevi za verifikaciju</h2><p className="muted">Odobri oznaku samo nakon provjere poslovnog identiteta. Odluka automatski ažurira oznaku na javnom profilu izvođača.</p><div className="list">{verificationRequests.filter(r=>[r.legal_business_name,r.contractor_id,r.contact_phone,r.message,r.status].some(v=>String(v||"").toLowerCase().includes(query.toLowerCase()))).map(request=>{const contractor=contractorProfiles.find(item=>item.user_id===request.contractor_id);const profile=profiles.find(item=>item.id===request.contractor_id);return <article className="panel" key={request.id} style={{padding:16}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><strong>{request.legal_business_name}</strong><p className="muted">{contractor?.company_name||"Naziv profila nije dostupan"} · {profile?.full_name||"Bez imena"} · {profile?.city||"Grad nije unesen"}</p><small className="muted">Zaprimljeno: {date(request.created_at)} · Status: {request.status==="pending"?"Čeka provjeru":request.status==="approved"?"Odobreno":"Odbijeno"}</small></div><span className="pill">{request.status==="pending"?"Na čekanju":request.status==="approved"?"Verificiran":"Odbijeno"}</span></div><p style={{whiteSpace:"pre-wrap"}}>{request.message}</p><p className="muted">Telefon: {request.contact_phone}</p>{request.registration_url&&<p><a href={request.registration_url} target="_blank" rel="noopener noreferrer">Otvori javnu poveznicu za provjeru ↗</a></p>}<small className="muted">ID izvođača: {request.contractor_id}</small>{request.status==="pending"&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}><button disabled={reviewing===request.id} onClick={()=>void reviewVerification(request,"approved")}>{reviewing===request.id?"Spremam…":"✓ Odobri verifikaciju"}</button><button className="light" disabled={reviewing===request.id} onClick={()=>void reviewVerification(request,"rejected")}>Odbij zahtjev</button></div>}{request.admin_note&&<p className="notice" style={{marginTop:12}}>Napomena: {request.admin_note}</p>}</article>})}{verificationRequests.length===0&&<div className="panel"><p className="muted">Još nema zahtjeva za verifikaciju.</p></div>}</div></section>}
  {tab==="traffic"&&<TrafficAnalytics/>}
  {tab==="users"&&<><div className="grid3" style={{marginBottom:14}}><div className="panel"><small className="muted">Profili izvođača</small><h2>{contractorProfiles.length}</h2></div><div className="panel"><small className="muted">Verificirani</small><h2>{contractorProfiles.filter(p=>p.verified_at).length}</h2></div><div className="panel"><small className="muted">Čekaju provjeru</small><h2>{contractorProfiles.filter(p=>!p.verified_at).length}</h2></div></div><div className="list">{filteredProfiles.map(p=>{const cp=contractorProfiles.find(item=>item.user_id===p.id);return <div className="item" key={p.id}><div style={{minWidth:0}}><strong>{p.full_name||"Bez imena"}</strong><p className="muted">{role(p.role)} · {p.city||"Grad nije unesen"} · {date(p.created_at)}</p>{cp&&<p className="muted">{cp.company_name||"Profil bez naziva tvrtke"} · {cp.verified_at?"Verificiran "+date(cp.verified_at):"Nije verificiran"} · {(cp.service_areas||[]).join(", ")||"Područje nije uneseno"}</p>}<small className="muted">{p.id}</small></div>{cp&&<span className="pill">{cp.verified_at?"Verificiran":"Provjera potrebna"}</span>}</div>})}{filteredProfiles.length===0&&<div className="panel">Nema rezultata.</div>}</div></>}
  {tab==="projects"&&<div className="list">{filteredProjects.map(p=><div className="item" key={p.id}><div><strong>{p.title}</strong><p className="muted">{p.city||"Lokacija nije unesena"} · {status(p.status)} · {date(p.created_at)}</p><small className="muted">Klijent: {p.client_id}</small></div><Link className="btn light" href={"/projekt/"+p.id}>Otvori projekt</Link></div>)}{filteredProjects.length===0&&<div className="panel">Nema rezultata.</div>}</div>}
  {tab==="quotes"&&<div className="list">{filteredQuotes.map(q=><div className="item" key={q.id}><div><strong>{money(q.total_eur)} · {status(q.status)}</strong><p className="muted">Projekt: {q.project_id} · Izvođač: {q.contractor_id}</p><small className="muted">{date(q.created_at)}</small></div><Link className="btn light" href={"/projekt/"+q.project_id}>Otvori projekt</Link></div>)}{filteredQuotes.length===0&&<div className="panel">Nema rezultata.</div>}</div>}
  {tab==="subscriptions"&&<div className="list">{filteredSubscriptions.map(s=><div className="item" key={s.contractor_id}><div><strong>{String(s.plan||"").toUpperCase()} · {status(s.status)}</strong><p className="muted">Izvođač: {s.contractor_id} · {s.billing_interval||"—"}</p><small className="muted">{s.current_period_end?"Vrijedi do "+date(s.current_period_end):"Bez datuma isteka"}</small></div></div>)}{filteredSubscriptions.length===0&&<div className="panel">Nema rezultata.</div>}</div>}
  {tab==="sources"&&<div className="list">{sources.filter(s=>[s.source_name,s.last_error||"",String(s.last_http_status||"")].some(v=>v.toLowerCase().includes(query.toLowerCase()))).map(s=><div className="item" key={s.id}><div style={{minWidth:0}}><strong>{s.source_name}</strong><p className="muted">{s.active?"Aktivan":"Neaktivan"} · HTTP {s.last_http_status??"—"} · {date(s.last_checked_at)}</p>{s.changed_since_last_check&&<span className="notice">Promjena sadržaja – pregled potreban</span>}{s.last_error&&<p className="notice error">{s.last_error}</p>}</div><Link className="btn light" href="/admin/cijene">Detalji</Link></div>)}{sources.length===0&&<div className="panel">Nema izvora.</div>}</div>}
  <p className="muted" style={{marginTop:24,fontSize:12}}>Admin board je operativni pregled. Promjene korisničkih računa, pretplata i naplate nisu izložene bez zasebnih sigurnih administratorskih akcija.</p>
 </div></main>;
}
