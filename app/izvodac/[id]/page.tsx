"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type Contractor={user_id:string;company_name:string;description:string|null;services:string[];service_areas:string[];website:string|null;verified_at:string|null;logo_path:string|null;portfolio_paths:string[]};
type Review={id:string;rating:number;comment:string|null;created_at:string};
function safeWebsite(value:string|null){if(!value)return null;try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.toString():null;}catch{return null;}}
export default function JavniProfil(){
 const {id}=useParams<{id:string}>();
 const [item,setItem]=useState<Contractor|null>(null);const [reviews,setReviews]=useState<Review[]>([]);const [mediaUrls,setMediaUrls]=useState<{logo:string|null;portfolio:string[]}>({logo:null,portfolio:[]});const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{(async()=>{try{const db=createClient();const [{data,error:profileError},{data:reviewRows,error:reviewError}]=await Promise.all([
  db.from("contractor_profiles").select("user_id,company_name,description,services,service_areas,website,verified_at,logo_path,portfolio_paths").eq("user_id",id).maybeSingle(),
  db.from("contractor_reviews").select("id,rating,comment,created_at").eq("contractor_id",id).order("created_at",{ascending:false}).limit(100)
 ]);if(profileError)throw profileError;if(reviewError)throw reviewError;if(!data){setError("Ovaj javni profil nije pronađen.");return;}setItem(data);setReviews(reviewRows||[]);const storage=db.storage.from("contractor-media");setMediaUrls({logo:data.logo_path?storage.getPublicUrl(data.logo_path).data.publicUrl:null,portfolio:(data.portfolio_paths||[]).map((path:string)=>storage.getPublicUrl(path).data.publicUrl)});}catch(e){setError(e instanceof Error?e.message:"Ne mogu učitati profil.");}finally{setLoading(false);}})();},[id]);
 const average=reviews.length?reviews.reduce((sum,r)=>sum+Number(r.rating),0)/reviews.length:0;
 const website=safeWebsite(item?.website||null);
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/izvodaci">← Svi izvođači</Link></nav>
  {loading?<p className="muted">Učitavam javni profil…</p>:error?<div className="panel"><h1>Profil nije dostupan</h1><p className="muted">{error}</p><Link className="btn" href="/izvodaci">Pregledaj izvođače</Link></div>:item&&<>
   <header className="pagehead"><div style={{display:"flex",alignItems:"center",gap:18,flexWrap:"wrap"}}>{mediaUrls.logo&&<img src={mediaUrls.logo} alt={"Logotip tvrtke "+item.company_name} style={{width:104,height:104,objectFit:"contain",borderRadius:16,background:"white",padding:8,border:"1px solid var(--border,#e5e7eb)"}}/>}<div><div className="eyebrow">JAVNI PROFIL IZVOĐAČA</div><h1>{item.company_name}</h1><div style={{marginTop:8}}>{item.verified_at?<span className="pill" style={{color:"var(--green)"}}>✓ RENOVA verificiran profil</span>:<span className="pill" style={{color:"#80602b",background:"#f7f1e4"}}>Profil još nije verificiran</span>}</div></div></div><p className="muted">{item.service_areas?.join(" · ")||"Područje rada nije navedeno"}</p>
    <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:16}}>{reviews.length>0?<><strong style={{fontSize:24,color:"var(--green)"}}>★ {average.toFixed(1)}</strong><span className="muted">{reviews.length} {reviews.length===1?"recenzija":reviews.length<5?"recenzije":"recenzija"}</span></>:<span className="pill">Još nema recenzija</span>}{website&&<a href={website} target="_blank" rel="noopener noreferrer">Web stranica ↗</a>}</div>
   </header>
   <section className="panel" aria-labelledby="contractor-inquiry-title" style={{marginBottom:16,borderLeft:"4px solid var(--green)",display:"flex",alignItems:"center",justifyContent:"space-between",gap:18,flexWrap:"wrap"}}>
    <div style={{flex:"1 1 270px",minWidth:0}}>
     <div className="eyebrow">Prvi korak</div>
     <h2 id="contractor-inquiry-title" style={{margin:"6px 0"}}>Pripremi upit za ovaj profil</h2>
     <p className="muted" style={{margin:"4px 0"}}>Na obrascu će izvođač već biti odabran. Tamo možeš opisati radove i provjeriti sve prije slanja.</p>
     <p className="muted" style={{margin:"4px 0",fontSize:14}}>Otvaranje obrasca ne šalje upit i ne dogovara termin. Prije angažmana provjeri podatke, dostupnost i uvjete iz ponude.</p>
    </div>
    <Link className="btn" href={"/novi-projekt?contractor="+encodeURIComponent(item.user_id)}>Otvori obrazac za upit <span aria-hidden="true">→</span></Link>
   </section>
   <div>
    <section className="panel"><h2>O nama</h2><p style={{whiteSpace:"pre-wrap"}}>{item.description||"Izvođač još nije dodao opis tvrtke."}</p><h3 style={{marginTop:24}}>Usluge</h3>{item.services?.length?<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{item.services.map(service=><span className="pill" key={service}>{service}</span>)}</div>:<p className="muted">Usluge nisu navedene.</p>}<h3 style={{marginTop:24}}>Područja rada</h3>{item.service_areas?.length?<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{item.service_areas.map(area=><span className="pill" key={area}>{area}</span>)}</div>:<p className="muted">Područje rada nije navedeno.</p>}
    </section>

   </div>
   {mediaUrls.portfolio.length>0&&<section className="section"><h2>Galerija radova</h2><p className="muted">{mediaUrls.portfolio.length} {mediaUrls.portfolio.length===1?"fotografija koju je izvođač dodao na profil":"fotografije koje je izvođač dodao na profil"}. Fotografije su predstavljene kao portfolio izvođača i same po sebi nisu potvrda RENOVA verifikacije.</p><div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))"}}>{mediaUrls.portfolio.map((url,index)=><a href={url} target="_blank" rel="noopener noreferrer" key={url}><img src={url} alt={"Fotografija radova tvrtke "+item.company_name+" "+(index+1)} loading="lazy" style={{width:"100%",height:220,objectFit:"cover",borderRadius:14}}/></a>)}</div></section>}
   <section className="section"><div style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:16,flexWrap:"wrap"}}><div><h2>Recenzije klijenata</h2><p className="muted">Recenzije mogu ostaviti klijenti nakon dovršetka projekta s prihvaćenom ponudom. Svaki projekt može imati jednu recenziju.</p></div>{reviews.length>0&&<div className="panel" style={{padding:"12px 18px",minWidth:130}}><strong style={{fontSize:25,color:"var(--green)"}}>★ {average.toFixed(1)}</strong><div className="muted" style={{fontSize:12}}>{reviews.length} {reviews.length===1?"recenzija":reviews.length<5?"recenzije":"recenzija"}</div></div>}</div>{reviews.length?<div className="list">{reviews.map(review=><article className="panel" key={review.id}><div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><div><strong style={{color:"var(--green)"}}>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</strong><span className="pill" style={{marginLeft:10}}>Dovršen projekt</span></div><small className="muted">{new Date(review.created_at).toLocaleDateString("hr-HR")}</small></div>{review.comment&&<p style={{whiteSpace:"pre-wrap",marginBottom:0,marginTop:12}}>{review.comment}</p>}</article>)}</div>:<div className="panel"><p className="muted">Ovaj izvođač još nema objavljenih recenzija. Ocjene se prikazuju tek nakon što klijent dovrši projekt i ostavi recenziju.</p></div>}</section>
  </>}
 </div></main>;
}
