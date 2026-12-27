"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import {categories,confirmedDifference,offerClarification,readSimpleQuote} from "@/lib/bathroom-pdf-pair";
import {inspectBathroomPdf} from "@/lib/bathroom-pdf-local-preview";
import styles from "../odluka-proba/report.module.css";
import actions from "../provjera-ponude-proba/review.module.css";
type Side="A"|"B";
type Offer=ReturnType<typeof readSimpleQuote>;
const eur=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const money=(n:number)=>eur.format(n/100);
const fixtures={
 A:["TEST PONUDA A","Demontaza: 480,00 EUR","Odvoz sute: 180,00 EUR","Vodovod: 1.020,00 EUR","Hidroizolacija: 470,00 EUR","Plocice: 1.730,00 EUR","Montaza sanitarija: 980,00 EUR","UKUPNO S PDV-om: 4.860,00 EUR"],
 B:["TEST PONUDA B","Demontaza: 480,00 EUR","Odvoz sute: 180,00 EUR","Vodovod: 1.020,00 EUR","Hidroizolacija: 470,00 EUR","Plocice: 1.430,00 EUR","Montaza sanitarija: 880,00 EUR","UKUPNO S PDV-om: 4.460,00 EUR"],
};
function ViewOffer({offer,side}:{offer:Offer;side:Side}){
 const draft=offerClarification(offer);
 const [copied,setCopied]=useState("");
 async function copyDraft(){if(!draft)return;try{await navigator.clipboard.writeText(draft);setCopied("Nacrt je kopiran. Ništa nije poslano.");}catch{setCopied("Kopiranje nije dostupno. Tekst možeš označiti i kopirati ručno.");}}
 return <section className={styles.panel} style={{overflowWrap:"anywhere"}}><h2>Ponuda {side}</h2>
  {offer.blocks.length>0&&<div role="status"><strong>Za pregled</strong><ul>{offer.blocks.map(x=><li key={x}>{x}</li>)}</ul></div>}
  <dl>{categories.map(([id,label])=><div key={id}><dt><strong>{label}</strong></dt><dd>{offer.byCategory[id]?.map((row,i)=><p key={i}>Str. {row.page}: {row.quote}</p>)||"Nije pronađeno u PDF-u."}</dd></div>)}</dl>
  {offer.total&&<p><strong>Zbroj naveden u dokumentu</strong><br/>Str. {offer.total.page}: {offer.total.quote}</p>}
  {draft&&<details><summary>Pitanja za izvođača · ponuda {side}</summary>
   <p>Ovo je nacrt. Provjeri ga prije nego ga pošalješ.</p>
   <label htmlFor={"clarify-"+side}>Nacrt poruke za ponudu {side}</label>
   <textarea id={"clarify-"+side} value={draft} readOnly rows={8} style={{width:"100%",boxSizing:"border-box",maxWidth:"100%",minWidth:0}}/>
   <div className={styles.selector}><button type="button" onClick={()=>void copyDraft()}>Kopiraj pitanja za ponudu {side}</button></div>
   {copied&&<p role="status">{copied}</p>}
  </details>}
  {offer.unknown.length>0&&<details><summary>Ostali nerazvrstani redovi</summary><ul>{offer.unknown.map((row,i)=><li key={i}>Str. {row.page}: {row.quote}</li>)}</ul></details>}
 </section>
}
export default function PdfPairDemo(){
 const [offers,setOffers]=useState<Partial<Record<Side,Offer>>>({});
 const [alerts,setAlerts]=useState("");
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [confirmed,confirm]=useState(false);
 const loading=useRef(false);
 const inputA=useRef<HTMLInputElement>(null),inputB=useRef<HTMLInputElement>(null);
 async function execute(fn:()=>Promise<Partial<Record<Side,Offer>>>,replace:boolean){
  if(loading.current)return;
  loading.current=true;setBusy(true);setAlerts("");setNotice("");confirm(false);
  try{const updates=await fn();setOffers(old=>replace?updates:{...old,...updates});}
  catch(e){setAlerts(e instanceof Error&&/^(Odaberi PDF|Ovo nije|PDF je|Probaj PDF|Ovaj PDF)/.test(e.message)?e.message:"Čitanje PDF-a nije uspjelo.");
   if(offers.A||offers.B)setNotice("Prethodno učitane ponude ostale su otvorene. Za novu usporedbu ponovno potvrdi opseg.");}
  finally{loading.current=false;setBusy(false);}
 }
 function example(incomplete:boolean){
  if(inputA.current)inputA.current.value="";if(inputB.current)inputB.current.value="";
  void execute(async()=>{
   const {jsPDF}=await import("jspdf");
   async function load(side:Side){
    const pdf=new jsPDF();const lines=[...fixtures[side]];
    if(side==="B"&&incomplete){lines[2]="Odvoz nije ukljucen.";lines[7]="UKUPNO BEZ PDV-a: 4.280,00 EUR";}
    pdf.text(lines.slice(0,4),16,22);pdf.addPage();pdf.text(lines.slice(4),16,22);
    return readSimpleQuote((await inspectBathroomPdf(pdf.output("blob"))).pages);
   }
   const A=await load("A");const B=await load("B");return {A,B};
  },true);
 }
 function clearSide(side:Side){
  if(loading.current)return;
  setOffers(previous=>({...previous,[side]:undefined}));confirm(false);setAlerts("");
  setNotice("Uklonjen je samo PDF ponude "+side+".");
 }
 const ready=!!(!busy&&offers.A&&offers.B&&!offers.A.blocks.length&&!offers.B.blocks.length);
 const diff=ready&&offers.A&&offers.B?confirmedDifference(offers.A,offers.B,confirmed):null;
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PREMIUM · PROBA</small><h1>Dvije ponude, jedan pregled.</h1>
   <p>Uspoređuje samo jednostavne tekstualne PDF-ove za cijelu kupaonicu. PDF i tekst ostaju u pregledniku. Ova proba ne zove AI.</p></header>
  <section className={styles.panel}><h2>Odaberi dvije ponude</h2><p>Za probu koristi izmišljene dokumente. Svaki PDF smije imati do 3 MB i 6 stranica.</p>
   {(["A","B"] as const).map(side=><p key={side}><label htmlFor={"pair-"+side}>PDF ponuda {side}</label>{" "}
    <input id={"pair-"+side} style={{display:"block",width:"100%",maxWidth:"100%",minWidth:0,boxSizing:"border-box",marginTop:6}} ref={side==="A"?inputA:inputB} type="file" accept=".pdf,application/pdf" disabled={busy} onChange={e=>{
     const file=e.target.files?.[0];e.target.value="";if(file)void execute(async()=>({[side]:readSimpleQuote((await inspectBathroomPdf(file)).pages)}),false);
    }}/>{offers[side]&&<button type="button" className={actions.button} disabled={busy} onClick={()=>clearSide(side)}>Ukloni PDF ponude {side}</button>}</p>)}
   <div className={styles.selector}><button type="button" disabled={busy} className={actions.button} onClick={()=>example(false)}>Učitaj dvije ogledne ponude</button>
    <button type="button" disabled={busy} onClick={()=>example(true)}>Probaj s nejasnim PDV-om i odvozom</button>
    {(offers.A||offers.B)&&<button type="button" disabled={busy} onClick={()=>{setOffers({});confirm(false);setAlerts("");setNotice("Obje ponude uklonjene su iz ove probe.");if(inputA.current)inputA.current.value="";if(inputB.current)inputB.current.value="";}}>Ukloni ponude</button>}
   </div>
   {busy&&<p role="status">Čitam tekst PDF-ova…</p>}{alerts&&<p role="alert">{alerts}</p>}{notice&&<p role="status">{notice}</p>}
  </section>
  <section className={styles.panel} aria-live="polite">
   <h2>{diff?(diff.cheaper?"Ponuda "+diff.cheaper+" niža je za "+money(diff.cents):"Ponude imaju isti navedeni iznos"):"Razlika u cijeni nije prikazana"}</h2>
   {ready?<label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Provjerio sam da obje ponude uključuju isti opseg, količine i materijale.</label>
    :<p>Potrebna su dva čitljiva dokumenta s jasnim stavkama, usklađenim zbrojem i cijenom s PDV-om.</p>}
  </section>
  {offers.A&&<ViewOffer offer={offers.A} side="A"/>}{offers.B&&<ViewOffer offer={offers.B} side="B"/>}
  <footer><p><Link href="/sken-usporedba-proba">Imaš fotke ili skenove? Isprobaj ručnu provjeru →</Link></p><Link href="/provjera-ponude-proba">Vidi kako se potvrđuju nejasne stavke →</Link></footer>
 </main>
}
