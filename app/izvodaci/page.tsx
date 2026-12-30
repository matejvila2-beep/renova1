"use client";import Link from "next/link";import {useEffect,useState} from "react";import {createClient} from "@/lib/supabase/client";
import compact from "./disclosure.module.css";
type Contractor={user_id:string;company_name:string;description:string|null;services:string[];service_areas:string[];website:string|null;verified_at:string|null;logo_path:string|null;portfolio_paths:string[]};
type ReviewSummary={average:number;count:number};
function safeWebsite(value:string|null):string|null{
 if(!value)return null;try{const url=new URL(value);return ["http:","https:"].includes(url.protocol)&&!url.username&&!url.password?url.toString():null;}catch{return null;}
}
function searchKey(value:string){return value.trim().toLocaleLowerCase("hr").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/đ/g,"d");}
export default function Izvodaci(){
 const [items,setItems]=useState<Contractor[]>([]);
 const [reviewsState,setReviewsState]=useState<"loading"|"ready"|"unavailable">("loading");
 const [ratings,setRatings]=useState<Record<string,ReviewSummary>>({});
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [retry,setRetry]=useState(0);
 const [term,setTerm]=useState("");
 const [city,setCity]=useState("");
 const [service,setService]=useState("Sve usluge");
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  setLoading(true);setError("");setReviewsState("loading");setRatings({});
  async function load(){
   try{
    const db=createClient();
    const {data,error}=await db.from("contractor_profiles").select("user_id,company_name,description,services,service_areas,website,verified_at,logo_path,portfolio_paths").order("company_name").abortSignal(controller.signal);
    if(!active)return;
    if(error)throw error;
    setItems(data||[]);
   }catch{
    if(active){setItems([]);setError("Ne možemo učitati imenik. Pokušaj ponovno ili nastavi na pripremu projekta.");}
   }finally{if(active)setLoading(false);}
  }
  void load();return()=>{active=false;controller.abort();};
 },[retry]);
 useEffect(()=>{
  if(loading||error||!items.length)return;
  let active=true;
  const controller=new AbortController();
  setRatings({});setReviewsState("loading");
  async function loadRatings(){
   try{
    const ids=items.map(item=>item.user_id);
    const {data,error}=await createClient().from("contractor_reviews").select("contractor_id,rating").in("contractor_id",ids).abortSignal(controller.signal);
    if(!active)return;
    if(error)throw error;
    const grouped:Record<string,{sum:number;count:number}>={};
    for(const row of data||[]){grouped[row.contractor_id]??={sum:0,count:0};grouped[row.contractor_id].sum+=Number(row.rating);grouped[row.contractor_id].count++;}
    const summary:Record<string,ReviewSummary>={};
    for(const [id,value] of Object.entries(grouped))summary[id]={average:value.sum/value.count,count:value.count};
    setRatings(summary);setReviewsState("ready");
   }catch{if(active)setReviewsState("unavailable");}
  }
  void loadRatings();return()=>{active=false;controller.abort();};
 },[items,loading,error]);
 const cities=Array.from(new Set(items.flatMap(x=>x.service_areas||[]))).sort((a,b)=>a.localeCompare(b,"hr"));const services=Array.from(new Set(items.flatMap(x=>x.services||[]))).sort((a,b)=>a.localeCompare(b,"hr"));const cityInput=city.trim().replace(/\s+/g," ").normalize("NFC");
const candidateCity=cities.find(value=>searchKey(value)===searchKey(cityInput))||cityInput;
const projectHref=candidateCity?`/novi-projekt?city=${encodeURIComponent(candidateCity)}`:"/novi-projekt";
const filtered=items.filter(x=>(!cityInput||(x.service_areas||[]).some(area=>searchKey(area).includes(searchKey(cityInput))))&&(service==="Sve usluge"||(x.services||[]).includes(service))&&searchKey([x.company_name,x.description||"",...(x.services||[]),...(x.service_areas||[])].join(" ")).includes(searchKey(term)));
return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/dashboard">← Moje renovacije</Link></nav><header className="pagehead"><div className="eyebrow">RENOVA mreža</div><h1 id="glavni-sadrzaj" tabIndex={-1}>Pronađi izvođača za svoj projekt.</h1><p className="muted">Upiši grad pa provjeri tko radi na tom području.</p></header>
<div className="grid2" style={{maxWidth:850,marginBottom:22}}>
 <div className="field"><label htmlFor="contractor-city">Grad ili mjesto radova</label><input id="contractor-city" list={cities.length?"contractor-cities":undefined} value={city} maxLength={100} onChange={e=>setCity(e.target.value)} placeholder="Npr. Osijek, Đakovo…" style={{minHeight:44,fontSize:16}}/>{cities.length>0&&<datalist id="contractor-cities">{cities.map(value=><option key={value} value={value}/>)}</datalist>}</div>
 {!loading&&!error&&items.length>0&&<><div className="field"><label htmlFor="contractor-search">Tvrtka ili usluga</label><input id="contractor-search" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Npr. keramika…" style={{minHeight:44,fontSize:16}}/></div><div className="field"><label htmlFor="contractor-service">Vrsta usluge</label><select id="contractor-service" value={service} onChange={e=>setService(e.target.value)} style={{minHeight:44,fontSize:16}}><option>Sve usluge</option>{services.map(value=><option key={value}>{value}</option>)}</select></div></>}
</div>
{!loading&&!error&&items.length>0&&<p className="muted" role="status">Prikazano {filtered.length} od {items.length} profila izvođača.</p>}
{loading?<p className="muted" role="status">Učitavamo imenik…</p>:error?<div className="panel"><h2>Imenik je trenutačno nedostupan.</h2><p className="muted" role="alert">{error}</p><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button className="light" type="button" onClick={()=>setRetry(value=>value+1)}>Pokušaj ponovno</button><Link className="btn" href={projectHref}>Započni projekt</Link></div></div>:filtered.length===0?<section className="panel" aria-labelledby="directory-empty"><h2 id="directory-empty">{items.length===0?"Još nema objavljenih profila izvođača":"Nema izvođača za ovaj odabir"}</h2><p className="muted">{cityInput&&<>Traženo mjesto: <strong>{cityInput}</strong>. </>}Možeš pripremiti projekt i bez odabranog izvođača. To ne jamči da ćeš dobiti ponudu.</p><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:16}}><Link className="btn lime" href={projectHref}>Započni projekt</Link>{items.length>0&&<button type="button" className="btn secondary" onClick={()=>{setCity("");setTerm("");setService("Sve usluge");}}>Očisti filtre</button>}</div></section>:<div className="cards">{filtered.map(x=>{const website=safeWebsite(x.website);return <article className="card" key={x.user_id}><div className="num">RENOVA IZVOĐAČ</div><div style={{display:"flex",alignItems:"center",gap:14,margin:"12px 0"}}>{x.logo_path&&<img src={createClient().storage.from("contractor-media").getPublicUrl(x.logo_path).data.publicUrl} alt={"Logotip "+x.company_name} loading="lazy" style={{width:64,height:64,objectFit:"contain",borderRadius:12,background:"white",padding:5,border:"1px solid var(--border,#e5e7eb)"}}/>}<div><h3 style={{margin:"0 0 6px"}}><Link href={"/izvodac/"+x.user_id}>{x.company_name}</Link></h3>{x.verified_at?<span className="pill" style={{color:"var(--green)"}}>✓ RENOVA verificiran profil</span>:<span className="pill" style={{color:"#80602b",background:"#f7f1e4"}}>Profil još nije verificiran</span> }</div></div><p><Link className="btn secondary" href={"/izvodac/"+x.user_id} style={{minHeight:44}}>Pogledaj profil</Link></p>{ratings[x.user_id]?<p aria-label={"Prosječna ocjena "+ratings[x.user_id].average.toFixed(1)} style={{fontWeight:700,color:"var(--green)"}}>★ {ratings[x.user_id].average.toFixed(1)} <span className="muted" style={{fontWeight:400}}>({ratings[x.user_id].count} {ratings[x.user_id].count===1?"recenzija":ratings[x.user_id].count<5?"recenzije":"recenzija"})</span></p>:<p className="muted" style={{fontSize:13}}>{reviewsState==="unavailable"?"Ocjene su trenutačno nedostupne.":reviewsState==="loading"?"Učitavamo ocjene…":"Još nema objavljenih recenzija."}</p>}<details className={compact.peek}><summary>Pojedinosti o izvođaču</summary><div className={compact.content}><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{x.description||"Izvođač još nije dodao opis."}</p>{(x.portfolio_paths||[]).length>0&&<div style={{margin:"14px 0"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:9}}><strong style={{fontSize:13}}>Radovi iz galerije</strong><span className="muted" style={{fontSize:12}}>{x.portfolio_paths.length} fotografija</span></div><div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6}}>{x.portfolio_paths.slice(0,3).map((path,index)=><img key={path} src={createClient().storage.from("contractor-media").getPublicUrl(path).data.publicUrl} alt={"Primjer rada izvođača "+x.company_name+" "+(index+1)} loading="lazy" style={{width:"100%",height:92,objectFit:"cover",borderRadius:9,background:"#edf1eb"}} />)}</div></div>}<div style={{marginTop:16}}><strong style={{fontSize:13}}>Usluge</strong><p>{x.services.join(" · ")}</p></div><div><strong style={{fontSize:13}}>Područje rada</strong><p>{x.service_areas.join(" · ")}</p></div>{website&&<p><a href={website} target="_blank" rel="noopener noreferrer">Web stranica ↗</a></p>}</div></details></article>})}</div>}<p className="muted" style={{marginTop:24}}>Radiš adaptacije? <Link href="/prijava?role=contractor" style={{textDecoration:"underline"}}>Izradi profil izvođača</Link></p>
  <aside className={compact.proPreview} aria-labelledby="contractor-pro-info">
   <div><small>Contractor Pro · Uskoro dostupno</small><h2 id="contractor-pro-info">Kad klijent promijeni dogovor</h2>
   <p>Na primjeru kupaonice pogledaj kako bi iz istog predloška pripremio drugu verziju ponude.</p></div>
   <Link href="/pretplata#primjer-predloska">Isprobaj Pro predložak</Link>
  </aside></div></main>}