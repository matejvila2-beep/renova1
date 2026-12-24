"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Source={id:string;source_name:string;source_url:string;active:boolean;last_checked_at:string|null;last_http_status:number|null;changed_since_last_check:boolean;last_error:string|null};
type Contribution={id:number;city:string|null;property_type:string|null;area_m2:number|null;total_eur:number;accepted_at:string};
type LineSample={id:string;name:string;category:string;quantity:number;unit:string;unit_price_eur:number;vat_rate_percent:number;price_includes_vat:boolean;line_total_eur:number;quote:any};
export default function AdminCijene(){
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[allowed,setAllowed]=useState(false);
 const [sources,setSources]=useState<Source[]>([]),[contributions,setContributions]=useState<Contribution[]>([]),[lineSamples,setLineSamples]=useState<LineSample[]>([]);
 async function load(){
  const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){location.href="/prijava";return;}
  const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",user.id).single();
  if(profileError)throw profileError;if(profile?.role!=="admin"){setLoading(false);return;}setAllowed(true);
  const [s,c,l]=await Promise.all([
   db.from("price_sources").select("id,source_name,source_url,active,last_checked_at,last_http_status,changed_since_last_check,last_error").order("source_name"),
   db.from("market_quote_contributions").select("id,city,property_type,area_m2,total_eur,accepted_at").order("accepted_at",{ascending:false}).limit(100),
   db.from("quote_line_items").select("id,name,category,quantity,unit,unit_price_eur,vat_rate_percent,price_includes_vat,line_total_eur,quote:quotes!inner(status,project:projects!inner(city))").eq("quote.status","accepted").order("created_at",{ascending:false}).limit(250)
  ]);
  if(s.error)throw s.error;if(c.error)throw c.error;if(l.error)throw l.error;setSources(s.data||[]);setContributions(c.data||[]);setLineSamples((l.data||[]) as unknown as LineSample[]);
 }
 useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);
 async function reviewed(id:string){const db=createClient();const {error}=await db.from("price_sources").update({changed_since_last_check:false}).eq("id",id);if(error){setError(error.message);return;}setSources(rows=>rows.map(r=>r.id===id?{...r,changed_since_last_check:false}:r));}
 const money=(n:number)=>Number(n).toLocaleString("hr-HR",{minimumFractionDigits:2,maximumFractionDigits:2})+" €";
 const date=(v:string|null)=>v?new Date(v).toLocaleString("hr-HR"):"Još nije provjereno";
 if(loading)return <main className="page"><div className="wrap"><p>Učitavam nadzor cijena…</p></div></main>;
 if(!allowed)return <main className="page"><div className="wrap"><section className="panel"><h1>Pristup nije dopušten</h1><Link href="/dashboard">Nadzorna ploča</Link></section></div></main>;
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/admin">← Admin panel</Link></nav>
 <header className="pagehead"><div className="eyebrow">RENOVA · TRŽIŠNI PODACI</div><h1>Nadzor izvora cijena</h1><p className="muted">Dnevna provjera dostupnosti i promjena javnih stranica. Promjena sadržaja ne mijenja automatski cijene u kalkulatoru — administrator mora pregledati izvor i ručno potvrditi novi podatak.</p></header>
 {error&&<div className="notice error">{error}</div>}
 <div className="grid3"><div className="panel"><div className="eyebrow">Aktivni izvori</div><h2>{sources.filter(s=>s.active).length}</h2></div><div className="panel"><div className="eyebrow">Promjene za pregled</div><h2>{sources.filter(s=>s.changed_since_last_check).length}</h2></div><div className="panel"><div className="eyebrow">Prihvaćene ponude</div><h2>{contributions.length}</h2><p className="muted">Posljednjih 100 · bez podataka o klijentu</p></div></div>
 <section className="section"><h2>Javni izvori</h2><div className="list">{sources.map(s=><div className="item" key={s.id}><div style={{flex:1,minWidth:0}}><strong>{s.source_name}</strong><p className="muted">{date(s.last_checked_at)} · HTTP {s.last_http_status??"—"} · {s.active?"Aktivan":"Neaktivan"}</p><a href={s.source_url} target="_blank" rel="noreferrer">Otvori izvor ↗</a>{s.last_error&&<p className="notice error">{s.last_error}</p>}{s.changed_since_last_check&&<p className="notice"><strong>Sadržaj se promijenio — potrebna ručna provjera.</strong></p>}</div>{s.changed_since_last_check&&<button className="light" onClick={()=>reviewed(s.id)}>Označi pregledano</button>}</div>)}{sources.length===0&&<div className="panel">Nema registriranih izvora.</div>}</div></section>
 <section className="section"><h2>Stvarne prihvaćene ponude izvođača</h2><p className="muted">Ovdje se bilježe samo ponude koje je klijent prihvatio. Podaci o klijentu i izvođaču ne prikazuju se. Ukupan iznos po m² može se uspoređivati tek kada je poznata kvadratura i usporediv opseg radova.</p><div className="list">{contributions.map(c=><div className="item" key={c.id}><div><strong>{money(c.total_eur)}{c.area_m2&&c.area_m2>0?" · "+money(c.total_eur/Number(c.area_m2))+"/m²":""}</strong><p className="muted">{c.city||"Grad nije unesen"} · {c.property_type||"Vrsta prostora nije unesena"} · {c.area_m2?c.area_m2+" m²":"Bez kvadrature"}</p><small className="muted">{date(c.accepted_at)}</small></div></div>)}{contributions.length===0&&<div className="panel">Još nema prihvaćenih ponuda za tržišnu analitiku.</div>}</div></section>
 <section className="section"><h2>Usporedive stavke iz prihvaćenih ponuda</h2><p className="muted">Ovo su stvarne stavke iz ponuda koje su klijenti prihvatili. Prikaz je anonimiziran; cijena se ne objavljuje kao tržišni prosjek dok nema dovoljno usporedivih uzoraka po gradu, jedinici i opsegu.</p><div className="list">{lineSamples.map(item=>{const quote=item.quote;const project=Array.isArray(quote?.project)?quote.project[0]:quote?.project;return <div className="item" key={item.id}><div><strong>{item.name} · {money(Number(item.unit_price_eur))}/{item.unit}</strong><p className="muted">{project?.city||"Grad nije unesen"} · {item.category} · količina {item.quantity} {item.unit} · PDV {item.vat_rate_percent}% {item.price_includes_vat?"uključen":"nije uključen"}</p><small className="muted">Ukupno stavka: {money(Number(item.line_total_eur))}</small></div></div>;})}{lineSamples.length===0&&<div className="panel">Još nema prihvaćenih ponuda s detaljnim stavkama. Nove strukturirane ponude automatski će se pojaviti ovdje nakon prihvaćanja.</div>}</div></section>
 <p className="muted" style={{fontSize:12}}>Promjena HTML-a može biti posljedica oglasa, kolačića ili dizajna stranice. Zato se cijene ne ažuriraju automatski samo na temelju promjene sadržaja.</p>
 </div></main>;
}
