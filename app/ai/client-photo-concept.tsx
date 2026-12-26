"use client";
import {useEffect,useState} from "react";
type Line={label:string;minEur:number|null;maxEur:number|null;sourceUrl:string|null;observedOn:string|null;sourceScope:string|null};
type Result={mode:"fixture"|"sandbox";image:string;options:{preset:string;title:string;budgetStatus:string;estimate:{phases:{title:string;lines:Line[]}[]}}[]};
const endpoint="/api/ai/client-photo-concept";
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const selectedMime=new Set(["image/jpeg","image/png","image/webp"]);
const limit=1_700_000;

async function localJpeg(file:File){
 if(!selectedMime.has(file.type)||file.size<1||file.size>12_000_000)throw Error();
 const bitmap=await createImageBitmap(file);
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>24_000_000)throw Error();
  const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext("2d",{alpha:false});if(!context)throw Error();
  context.fillStyle="#ffffff";context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const jpeg=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",.82));
  if(!jpeg||jpeg.size>limit)throw Error();
  return jpeg;
 }finally{bitmap.close();}
}
export default function ClientPhotoConcept(){
 const [mode,setMode]=useState<"fixture"|"sandbox"|null>(null),[busy,setBusy]=useState(false),[result,setResult]=useState<Result|null>(null),[message,setMessage]=useState("");
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(""),[area,setArea]=useState("5"),[budget,setBudget]=useState(""),[scope,setScope]=useState("bath-standard"),[consent,setConsent]=useState(false);
 useEffect(()=>{const abort=new AbortController();fetch(endpoint,{signal:abort.signal,cache:"no-store"}).then(r=>r.json()).then(b=>{if(!abort.signal.aborted)setMode(b.status==="ready"&&(b.mode==="fixture"||b.mode==="sandbox")?b.mode:null);}).catch(()=>{});return()=>abort.abort();},[]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 if(!mode)return null;
 function choose(next:File|null){
  setResult(null);setConsent(false);setMessage("");
  if(next&&(!selectedMime.has(next.type)||next.size<1||next.size>12_000_000)){
   setMessage("Odaberi JPG, PNG ili WebP fotografiju do 12 MB.");setFile(null);setPreview("");return;
  }
  setFile(next);setPreview(next?URL.createObjectURL(next):"");
 }
 async function request(){
  if(!file||!consent||busy)return;
  setMessage("");setResult(null);setBusy(true);
  try{
   const jpeg=await localJpeg(file);
   const form=new FormData();
   form.set("image",jpeg,"room.jpg");form.set("room","bathroom");form.set("area",area);
   form.set("budget",budget);form.set("scope",scope);form.set("consent","1");
   const r=await fetch(endpoint,{method:"POST",body:form,cache:"no-store"});
   if(r.status===401||r.status===403){setMode(null);return;}
   if(!r.ok){const b=await r.json().catch(()=>({}));setMessage(b.status==="test_quota"?"Današnji jedini probni pokušaj već je iskorišten.":b.status==="synthetic_photo_required"?"Za ovu probu dopuštena je samo odobrena sintetička fotografija.":"Probni koncept trenutačno nije dostupan ili slika i unos nisu valjani.");return;}
   const b=await r.json();if(b.status!=="ready"||b.mode!==mode||!b.image?.startsWith("data:image/jpeg;base64,"))throw Error();
   setResult(b);
  }catch{setMessage("Fotografija se nije mogla obraditi ili probni koncept nije dostupan.");}finally{setBusy(false);}
 }
 return <section className="card" aria-labelledby="client-photo-title" style={{marginTop:16}}>
  <h2 id="client-photo-title">Probni koncept iz fotografije i budžeta</h2>
  <p>Izolirani primjer za kupaonicu u Osijeku, s 4–6 m² poda. {mode==="fixture"?"U ovoj provjeri slika rezultata je unaprijed pripremljena simulacija, ne rezultat stvarnog AI modela.":"Odobrena tehnička proba može obraditi isključivo točno određenu sintetičku sliku, jednom dnevno."} Cijene su djelomične i nisu provjera ponuda uživo.</p>
  <form onSubmit={e=>{e.preventDefault();void request();}}>
  <fieldset disabled={busy} style={{display:"grid",gap:12,maxWidth:520}}>
   <label>Prostorija <select name="room" value="bathroom" onChange={()=>{}}><option value="bathroom">Kupaonica</option></select></label>
   <label>Površina poda (4–6 m²) <input required inputMode="decimal" value={area} onChange={e=>{setArea(e.target.value);setResult(null);}} /></label>
   <label>Raspored <select value={scope} onChange={e=>{setScope(e.target.value);setResult(null);}}><option value="bath-standard">Zadržavam postojeći raspored</option><option value="bath-complex">Razmišljam o promjeni rasporeda</option></select></label>
   <label>Budžet u eurima <input required inputMode="decimal" maxLength={8} value={budget} onChange={e=>{setBudget(e.target.value);setResult(null);}} /></label>
   <label>Fotografija kupaonice <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choose(e.target.files?.[0]??null)} /></label>
   {preview&&<img src={preview} alt="Lokalni pregled odabrane fotografije" style={{maxWidth:"100%",maxHeight:240,objectFit:"contain"}}/>}
   <p>{mode==="fixture"?"Odaberi sintetičku fotografiju bez osobnih podataka. Lokalna simulacija ne kontaktira stvarni AI niti tražilicu.":"Odaberi isključivo unaprijed odobrenu sintetičku fotografiju. Očišćena slika i opis zahvata šalju se probnom AI modelu preko Vercel AI Gatewaya. Budžet, izvorni naziv i metapodaci ne šalju se modelu. Ne šaljemo ništa tražilici niti spremamo sliku u RENOVI."}</p>
   <label><input required type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} /> Potvrđujem da dopuštam obradu ove fotografije za probni koncept.</label>
   <button type="submit" disabled={!file||!consent} className="btn">{busy?"Pripremam probu…":"Prikaži probni koncept"}</button>
  </fieldset></form>
  <p role="status">{message}</p>
  {result&&<div><h3>{result.mode==="fixture"?"Simulirani vizualni koncept":"Probni AI vizualni koncept"}</h3><p>{result.mode==="fixture"?"Ovo nije stvarna AI obrada tvoje fotografije. ":""}Koncept nije tehnički nacrt ni jamstvo izvedivosti. Slika ne potvrđuje da se takav izgled može ostvariti u tvom budžetu.</p>
   <img src={result.image} alt="Sintetički primjer vizualnog koncepta" style={{width:"100%",maxWidth:650,height:"auto"}} />
   <h3>Što možeš provjeriti prema budžetu</h3>
   {result.options.map(option=><details key={option.preset} style={{marginBottom:12}}><summary style={{cursor:"pointer",minHeight:44}}>{option.title}</summary>
    <p>{option.budgetStatus==="above"?"Već poznati dio premašuje uneseni budžet.":option.budgetStatus==="unknown"?"Nema pouzdanih stavki za usporedbu s budžetom.":"Donja granica poznatog dijela ne prelazi budžet. Stvarni iznos i ukupni trošak nisu potvrđeni."}</p>
    <p>Provjeri stanje poda i instalacija, obuhvat radova, PDV i aktualnu dostupnost s lokalnim izvođačem.</p>
    {option.estimate.phases.map(p=><div key={p.title}><h4>{p.title}</h4><ul>{p.lines.map(l=><li key={l.label}>{l.label}: {l.minEur===null?"potrebna ponuda":l.maxEur===null?"od "+euro.format(l.minEur)+" · nema gornje granice":euro.format(l.minEur)+" – "+euro.format(l.maxEur)}
    {l.sourceUrl&&<> · <a href={l.sourceUrl} target="_blank" rel="noreferrer">Izvor cijene</a> ({l.observedOn}) · {l.sourceScope}</>}</li>)}</ul></div>)}
   </details>)}
  </div>}
 </section>;
}
