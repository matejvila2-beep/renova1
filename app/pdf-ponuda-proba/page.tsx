"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import {inspectBathroomPdf,type PdfResult} from "@/lib/bathroom-pdf-local-preview";
import styles from "../odluka-proba/report.module.css";
import actions from "../provjera-ponude-proba/review.module.css";
export default function PdfPreview(){
 const [result,setResult]=useState<PdfResult|null>(null);
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const locked=useRef(false);
 const input=useRef<HTMLInputElement>(null);
 async function read(get:()=>Blob|Promise<Blob>){
  if(locked.current)return;locked.current=true;setBusy(true);setError("");setResult(null);setNotice("Čitam PDF na ovom uređaju…");
  try{
   const output=await inspectBathroomPdf(await get());
   setResult(output);setNotice(output.pages.length===1?"Učitana je 1 stranica.":"Broj učitanih stranica: "+output.pages.length+".");
  }catch(e){setNotice("");setError(e instanceof Error&&/^(Odaberi PDF|Ovo nije|PDF je|Probaj PDF|Ovaj PDF)/.test(e.message)?e.message:"Ne mogu pročitati PDF. Probaj drugu datoteku.");}
  finally{locked.current=false;setBusy(false);}
 }
 function example(scan:boolean){
  return read(async()=>{
   if(input.current)input.current.value="";
   const {jsPDF}=await import("jspdf");
   const pdf=new jsPDF();
   if(scan){
    const c=document.createElement("canvas");c.width=650;c.height=280;
    const ctx=c.getContext("2d");if(!ctx)throw new Error("canvas");
    ctx.fillStyle="white";ctx.fillRect(0,0,650,280);ctx.fillStyle="#222";ctx.font="27px sans-serif";
    ctx.fillText("IZMIŠLJENA SKENIRANA PONUDA",18,65);
    ctx.fillText("Hidroizolacija: 470,00 EUR",18,130);
    pdf.addImage(c.toDataURL("image/png"),"PNG",16,18,170,75);
   }else{
    pdf.text(["TEST PONUDA ZA KUPAONICU","Demontaza: 480,00 EUR","Odvoz nije ukljucen."],16,22);
    pdf.addPage();
    pdf.text(["Hidroizolacija: 470,00 EUR","UKUPNO S PDV-om: 950,00 EUR"],16,22);
   }
   return pdf.output("blob");
  });
 }
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · PROBA</small><h1>Učitaj PDF ponudu.</h1>
   <p>Dokument se čita na tvom uređaju. PDF i tekst ne šalju se na poslužitelj ili AI-ju.</p></header>
  <section className={styles.panel}>
   <h2>Odaberi izmišljenu ponudu</h2>
   <p>PDF do 3 MB i 6 stranica. Ova proba ne čita tekst iz slike.</p>
   <label htmlFor="offer-file">PDF ponuda</label>{" "}
   <input ref={input} id="offer-file" type="file" accept=".pdf,application/pdf" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void read(()=>file);}}/>
   <div className={styles.selector}>
    <button className={actions.button} type="button" disabled={busy} onClick={()=>void example(false)}>Probaj PDF s tekstom</button>
    <button className={actions.button} type="button" disabled={busy} onClick={()=>void example(true)}>Probaj PDF sken</button>
    {result&&<button type="button" disabled={busy} onClick={()=>{setResult(null);setError("");setNotice("Ponuda je uklonjena iz prikaza.");if(input.current)input.current.value="";}}>Ukloni ponudu</button>}
   </div>
   {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  </section>
  {result&&<section className={styles.panel}>
   <h2>Izvorni tekst po stranicama</h2>
   {result.emptyPages.length>0&&<p role="status">Na stranicama {result.emptyPages.join(", ")} nisam našao tekst koji se može označiti. To može biti sken. Za te stranice ne prikazujem cijene.</p>}
   {result.pages.filter(page=>page.lines.length).map(page=><details open key={page.number}><summary>Stranica {page.number}</summary><ul>{page.lines.map((line,i)=><li key={i}>{line}</li>)}</ul></details>)}
  </section>}
  <footer><Link href="/provjera-ponude-proba">Vidi kako se potvrđuju nejasne stavke →</Link></footer>
 </main>
}
