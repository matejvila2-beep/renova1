"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type ProjectUpdate={id:string;title:string;body:string|null;photo_paths:string[];created_at:string};
type ProjectMessage={id:string;body:string;created_at:string};
type Quote={id:string;total_eur:number;description:string|null;status:string};
type Photo={path:string;url:string;title:string;created_at:string};

export default function Projekt(){
 const {id}=useParams<{id:string}>();
 const [project,setProject]=useState<any>(null);
 const [profile,setProfile]=useState<any>(null);
 const [quotes,setQuotes]=useState<Quote[]>([]);
 const [updates,setUpdates]=useState<ProjectUpdate[]>([]);
 const [messages,setMessages]=useState<ProjectMessage[]>([]);
 const [photos,setPhotos]=useState<Photo[]>([]);
 const [amount,setAmount]=useState("");
 const [description,setDescription]=useState("");
 const [note,setNote]=useState("");
 const [msg,setMsg]=useState("");
 const [files,setFiles]=useState<File[]>([]);
 const [uploading,setUploading]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");

 async function load(){
  const db=createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user){location.href="/prijava";return;}
  const [p,me,q,u,m]=await Promise.all([
   db.from("projects").select("*").eq("id",id).single(),
   db.from("profiles").select("*").eq("id",user.id).single(),
   db.from("quotes").select("*").eq("project_id",id).order("created_at",{ascending:false}),
   db.from("project_updates").select("*").eq("project_id",id).order("created_at",{ascending:false}),
   db.from("project_messages").select("*").eq("project_id",id).order("created_at",{ascending:true})
  ]);
  if(p.error)throw p.error;if(me.error)throw me.error;
  setProject(p.data);setProfile(me.data);setQuotes(q.data||[]);setUpdates(u.data||[]);setMessages(m.data||[]);
  const paths=(u.data||[]).flatMap((item:ProjectUpdate)=> (item.photo_paths||[]).map(path=>({path,title:item.title,created_at:item.created_at})));
  const signed=await Promise.all(paths.map(async (photo:any)=>{const {data,error}=await db.storage.from("project-photos").createSignedUrl(photo.path,3600);return error?null:{...photo,url:data.signedUrl};}));
  setPhotos(signed.filter(Boolean) as Photo[]);
 }
 useEffect(()=>{load().catch(e=>setError(e.message));},[id]);

 async function offer(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const {error}=await db.from("quotes").insert({project_id:id,contractor_id:user.id,total_eur:Number(amount),description,status:"sent"});
   if(error)throw error;setAmount("");setDescription("");setSuccess("Ponuda je poslana klijentu.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri slanju ponude.");}
 }
 async function decide(qid:string,status:string){
  setError("");setSuccess("");
  try{const db=createClient();const {error}=await db.from("quotes").update({status}).eq("id",qid);if(error)throw error;setSuccess(status==="accepted"?"Ponuda je prihvaćena.":"Ponuda je odbijena.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Greška pri odluci.");}
 }
 async function postMessage(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const {error}=await db.from("project_messages").insert({project_id:id,sender_id:user.id,body:msg.trim()});if(error)throw error;setMsg("");await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri slanju poruke.");}
 }
 async function postUpdate(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");setUploading(true);
  const db=createClient();const uploaded:string[]=[];
  try{
   const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   if(files.length>4)throw new Error("U jednoj objavi možeš dodati najviše 4 fotografije.");
   for(const file of files){
    if(!["image/jpeg","image/png","image/webp","image/heic"].includes(file.type))throw new Error("Podržani su JPG, PNG, WEBP i HEIC formati.");
    if(file.size>10*1024*1024)throw new Error("Svaka fotografija mora biti manja od 10 MB.");
    const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");
    const path=id+"/"+crypto.randomUUID()+"-"+safeName;
    const {error}=await db.storage.from("project-photos").upload(path,file,{contentType:file.type,upsert:false});
    if(error)throw error;uploaded.push(path);
   }
   const {error}=await db.from("project_updates").insert({project_id:id,author_id:user.id,title:note.trim(),body:note.trim(),photo_paths:uploaded});
   if(error)throw error;
   setNote("");setFiles([]);const picker=document.getElementById("project-photo-input") as HTMLInputElement|null;if(picker)picker.value="";
   setSuccess("Ažuriranje projekta je objavljeno.");await load();
  }catch(e){
   if(uploaded.length)await db.storage.from("project-photos").remove(uploaded);
   setError(e instanceof Error?e.message:"Greška pri objavi ažuriranja.");
  }finally{setUploading(false);}
 }
 if(!project)return <main className="page"><div className="wrap"><Link href="/dashboard">← Nadzorna ploča</Link><p>{error||"Učitavam projekt…"}</p></div></main>;
 const client=profile?.role==="client";
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">← Nadzorna ploča</Link></nav>
  <header className="pagehead"><div className="eyebrow">{project.city} · {project.property_type}</div><h1>{project.title}</h1><p className="muted">{project.area_m2} m² · {project.status} · {project.progress_percent}% dovršeno</p><div className="progress"><span style={{width:project.progress_percent+"%"}}/></div></header>
  {error&&<div className="notice error" style={{marginBottom:14}}>{error}</div>}{success&&<div className="notice" style={{marginBottom:14}}>{success}</div>}
  <div className="panel"><h2>Opis projekta</h2><p>{project.description||"Nema dodatnog opisa."}</p><p className="muted">Budžet: {project.budget_eur?Number(project.budget_eur).toLocaleString("hr-HR")+" €":"Nije naveden"}</p></div>
  {client?<section className="section"><h2>Ponude izvođača</h2><div className="list">{quotes.map(q=><div className="item" key={q.id}><div><h3>{Number(q.total_eur).toLocaleString("hr-HR")} €</h3><p className="muted">{q.description}</p><span className="pill">{q.status}</span></div>{q.status==="sent"&&project.status!=="quoted"&&<div style={{display:"flex",gap:8}}><button onClick={()=>decide(q.id,"accepted")}>Prihvati</button><button className="light" onClick={()=>decide(q.id,"rejected")}>Odbij</button></div>}</div>)}{quotes.length===0&&<p className="muted">Još nema pristiglih ponuda.</p>}</div></section>:project.status==="open"&&<div className="panel" style={{marginTop:24}}><h2>Pošalji ponudu</h2><form className="form" onSubmit={offer}><div className="field"><label>Ukupna cijena (€)</label><input required type="number" min="0" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></div><div className="field"><label>Opis ponude</label><textarea value={description} onChange={e=>setDescription(e.target.value)}/></div><button>Pošalji ponudu</button></form></div>}
  <section className="section"><h2>Napredak projekta</h2><div className="panel"><form className="form" onSubmit={postUpdate}>
   <div className="field"><label>Što je novo na projektu?</label><input required maxLength={120} value={note} onChange={e=>setNote(e.target.value)} placeholder="Npr. Završeni su pripremni radovi"/></div>
   <div className="field"><label>Fotografije s gradilišta (do 4, max 10 MB po fotografiji)</label><input id="project-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small className="muted">{files.length?files.map(f=>f.name).join(" · "):"JPG, PNG, WEBP ili HEIC"}</small></div>
   <button disabled={uploading}>{uploading?"Objavljujem…":"Objavi ažuriranje"}</button>
  </form></div>
  <div className="list" style={{marginTop:16}}>{updates.map(u=><article className="panel" key={u.id}><strong>{u.title}</strong>{u.body&&<p>{u.body}</p>}<small className="muted">{new Date(u.created_at).toLocaleString("hr-HR")}</small>{(u.photo_paths||[]).length>0&&<div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))"}}>{photos.filter(photo=>(u.photo_paths||[]).includes(photo.path)).map(photo=><a href={photo.url} target="_blank" rel="noreferrer" key={photo.path}><img src={photo.url} alt={"Fotografija projekta: "+u.title} style={{width:"100%",height:180,objectFit:"cover",borderRadius:12}}/></a>)}</div>}</article>)}</div>
  {photos.length>0&&<div className="section"><h2>Fotografije projekta</h2><p className="muted">Fotografije su dostupne članovima ovog projekta.</p><div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))"}}>{photos.map(photo=><a href={photo.url} target="_blank" rel="noreferrer" key={photo.path}><img src={photo.url} alt={"Fotografija projekta: "+photo.title} style={{width:"100%",height:190,objectFit:"cover",borderRadius:14}}/><small className="muted">{photo.title}</small></a>)}</div></div>}
  </section>
  <section className="section"><h2>Razgovor</h2><div className="panel"><div className="list">{messages.map(m=><div className="item" key={m.id}>{m.body}<small className="muted">{new Date(m.created_at).toLocaleString("hr-HR")}</small></div>)}</div><form className="form" style={{marginTop:18}} onSubmit={postMessage}><div className="field"><label>Poruka</label><textarea required maxLength={5000} value={msg} onChange={e=>setMsg(e.target.value)}/></div><button>Pošalji poruku</button></form></div></section>
 </div></main>;
}