"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {scanQuotePdf,type ScanPage} from "@/lib/bathroom-pdf-ocr-preview";
import styles from "../odluka-proba/report.module.css";
import ScanPriceReview from "./scan-price-review";
export default function BathroomScanPreview(){
 const running=useRef(false);
 const current=useRef<AbortController|null>(null);
 const mounted=useRef(true);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState("");
 const [error,setError]=useState("");
 const [pages,setPages]=useState<ScanPage[]>([]);
 const file=useRef<HTMLInputElement>(null);
 const camera=useRef<HTMLInputElement>(null);
 function clearFiles(){if(file.current)file.current.value="";if(camera.current)camera.current.value="";}
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;current.current?.abort();};},[]);
 useEffect(()=>()=>{for(const p of pages)URL.revokeObjectURL(p.url);},[pages]);
 async function read(get:()=>Blob|Promise<Blob>){
  if(running.current)return;running.current=true;
  const controller=new AbortController();current.current=controller;setBusy(true);setError("");setStatus("Pripremam novo čitanje…");
  try{
   const next=await scanQuotePdf(await get(),text=>{if(mounted.current)setStatus(text);},controller.signal);
   if(mounted.current){setPages(next);setStatus("Čitanje završeno. Provjeri svaki iznos na slici.");}
   else for(const p of next)URL.revokeObjectURL(p.url);
  }catch(e){if(mounted.current){clearFiles();setStatus("");setError(e instanceof Error&&/^(Odaberi PDF|Ovo nije|PDF je|Proba skenova|Dimenzije|Sken nije|Slika nije|Fotografija|Čitanje je prekinuto|Čitanje traje predugo)/.test(e.message)?e.message:"Čitanje skena nije uspjelo u ovom pregledniku.");}}
  finally{running.current=false;current.current=null;if(mounted.current)setBusy(false);}
 }
 function tryExample(photo=false){
  clearFiles();
  void read(async()=>{
   const {jsPDF}=await import("jspdf");
   const canvas=document.createElement("canvas");canvas.width=960;canvas.height=420;
   const ctx=canvas.getContext("2d");if(!ctx)throw new Error("canvas");
   ctx.fillStyle="#fff";ctx.fillRect(0,0,960,420);ctx.fillStyle="#111";ctx.font="36px sans-serif";
   ["IZMIŠLJENA PONUDA ZA KUPAONICU","Odvoz šute nije uključen.","Hidroizolacija: 470,00 EUR","Ukupno s PDV-om: 470,00 EUR"].forEach((line,i)=>ctx.fillText(line,32,70+i*73));
   if(photo)return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Slika nije čitljiva.")),"image/jpeg",.9));
   const pdf=new jsPDF();pdf.addImage(canvas.toDataURL("image/png"),"PNG",16,18,178,78);
   return pdf.output("blob");
  });
 }
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · PROBA</small><h1>Pročitaj skeniranu ponudu.</h1><p>Čitanje je na ovom uređaju. PDF i prepoznati tekst ne šalju se AI-ju niti na poslužitelj.</p></header>
  <section className={styles.panel}><h2>Odaberi izmišljeni sken</h2><p>PDF do 3 MB i dvije stranice ili fotografija JPG/PNG do 8 MB. Prepoznati iznosi nisu provjereni i ne ulaze u usporedbu.</p>
   <div style={{display:"grid",gap:12,gridTemplateColumns:"minmax(0,1fr)"}}>
    <div style={{minWidth:0}}><label htmlFor="scan-quote">Odaberi PDF ili fotografiju</label><input id="scan-quote" style={{display:"block",width:"100%",maxWidth:"100%",minWidth:0,boxSizing:"border-box"}} ref={file} type="file" accept=".pdf,application/pdf,.png,.jpg,.jpeg,image/png,image/jpeg" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void read(()=>f);}}/></div>
    <div style={{minWidth:0}}><label htmlFor="scan-camera">Fotografiraj ponudu</label><input id="scan-camera" style={{display:"block",width:"100%",maxWidth:"100%",minWidth:0,boxSizing:"border-box"}} ref={camera} type="file" accept="image/jpeg,image/png" capture="environment" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void read(()=>f);}}/><small>Na podržanom uređaju otvara stražnju kameru. Datoteka se obrađuje lokalno.</small></div>
   </div>
   <div className={styles.selector}><button type="button" disabled={busy} onClick={()=>tryExample()}>Učitaj ogledni sken</button>
    <button type="button" disabled={busy} onClick={()=>tryExample(true)}>Isprobaj oglednu fotografiju</button>
    {busy&&<button type="button" onClick={()=>current.current?.abort()}>Prekini čitanje</button>}
    {!!pages.length&&<button type="button" disabled={busy} onClick={()=>{setPages([]);setStatus("Sken je maknut iz prikaza.");clearFiles();}}>Ukloni sken</button>}
   </div>
   {status&&<p role="status">{status}</p>}{busy&&pages.length>0&&<p>Prethodno čitanje ostaje prikazano dok novi dokument ne bude spreman.</p>}{error&&<p role="alert">{error}{pages.length>0?" Prethodno čitanje i potvrde ostale su dostupne.":""}</p>}
  </section>
  {pages.map(p=><section className={styles.panel} key={p.url}>
   <h2>Stranica {p.number} · nije provjerena</h2>
   <img src={p.url} alt={"Snimka izvorne stranice "+p.number} style={{width:"100%",height:"auto",border:"1px solid #c9dbd5"}}/>
   <h3>Prepoznati tekst</h3>
   {p.text.trim()?<><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{p.text}</pre><ScanPriceReview text={p.text} page={p.number} /></>:<p>Na slici nema čitljivog teksta. Probaj jasniji sken.</p>}
  </section>)}
  <footer><Link href="/dvije-ponude-proba">Vidi usporedbu tekstualnih PDF-ova →</Link></footer>
 </main>
}
