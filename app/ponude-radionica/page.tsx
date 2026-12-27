"use client";
import {useEffect,useRef,useState} from "react";
import {toCents} from "@/lib/osijek-quote-compare";
import Link from "next/link";
import {contractorTemplates,createLocalDraft,lineCents,totalCents,readWorkshopCopy,writeWorkshopCopy,workshopStorageKey,type DraftLine,type Template,type LocalWorkshopCopy} from "@/lib/contractor-workshop-preview";
import styles from "../odluka-proba/report.module.css";
import actions from "../provjera-ponude-proba/review.module.css";
const euro=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
const money=(cents:number)=>euro.format(cents/100);
export default function ContractorWorkshopPreview(){
 const [template,setTemplate]=useState<Template>("bathroom");
 const [rows,setRows]=useState<DraftLine[]|null>(null);
 const [notice,setNotice]=useState("");
 const [pending,setPending]=useState<Template|"restore"|null>(null);
 const [saved,setSaved]=useState<LocalWorkshopCopy|null>(null);
 const [saveNotice,setSaveNotice]=useState("");
 const [removeSaved,setRemoveSaved]=useState(false);
 useEffect(()=>{try{setSaved(readWorkshopCopy(localStorage.getItem(workshopStorageKey)));}catch{}},[]);
 const [exporting,setExporting]=useState(false);
 const [exportNotice,setExportNotice]=useState("");
 const exportingNow=useRef(false);
 const original=createLocalDraft(template);
 const originalTotal=totalCents(original);
 const draftTotal=rows?totalCents(rows):null;
 async function exportDemo(){
  if(exportingNow.current||rows===null||draftTotal===null)return;
  exportingNow.current=true;setExporting(true);setExportNotice("");
  try{
   const {saveQuotePdf}=await import("@/lib/quote-pdf");
   await saveQuotePdf({id:"DEMO-PRO",company:"Ogledni izvođač",project:contractorTemplates[template].label,total:draftTotal/100,demo:true,
    description:"Ogledna radna kopija predloška. Ne predstavlja ponudu niti potvrdu stvarne cijene.",
    items:rows.map(row=>({name:row.label,category:"radovi",quantity:toCents(row.quantity)!/100,unit:row.unit,unit_price_eur:toCents(row.rate)!/100,vat_rate_percent:25,price_includes_vat:true,line_total_eur:lineCents(row)!/100}))});
   setExportNotice("Ogledni PDF je spreman za preuzimanje. Ništa nije poslano.");
  }catch{setExportNotice("PDF nije dostupan. Radna kopija ostala je otvorena.");}
  finally{exportingNow.current=false;setExporting(false);}
 }
 function useTemplate(which:Template){
  setTemplate(which);setRows(createLocalDraft(which));setPending(null);setExportNotice("");setNotice("Nova kopija je spremna. Izvorni predložak nije promijenjen.");
 }
 function request(which:Template){if(rows)setPending(which);else useTemplate(which);}
 function restore(){
  if(!saved)return;
  setTemplate(saved.template);setRows(saved.rows.map(r=>({...r})));setPending(null);setExportNotice("");
  setNotice("Učitana je spremljena kopija s ovog uređaja.");
 }
 function saveLocal(){
  if(!rows)return;
  const payload=writeWorkshopCopy(template,rows);
  if(!payload)return;
  try{localStorage.setItem(workshopStorageKey,payload);setSaved(readWorkshopCopy(payload));setSaveNotice("Kopija je spremljena samo u ovom pregledniku.");}
  catch{setSaveNotice("Spremanje nije dostupno. Radna kopija ostala je otvorena.");}
 }
 function clearSaved(){
  try{localStorage.removeItem(workshopStorageKey);setSaved(null);setRemoveSaved(false);setSaveNotice("Spremljena kopija je uklonjena. Otvoreni rad se ne mijenja.");}
  catch{setSaveNotice("Spremljena kopija nije uklonjena.");}
 }
 function edit(id:string,field:"quantity"|"rate",value:string){setExportNotice("");setRows(old=>old?.map(row=>row.id===id?{...row,[field]:value}:row)??null);}
 return <main className={styles.main}>
  <header className={styles.header}><small>RENOVA PRO · OGLEDNA RADIONICA</small><h1>Ne piši istu ponudu dvaput.</h1>
   <p>Kreni od predloška i prilagodi kopiju novom poslu. Primjer ništa ne šalje. Kopiju možeš po želji spremiti samo na ovom uređaju; iznosi su izmišljeni.</p></header>
  <section className={styles.panel}>
   <h2>Odaberi predložak</h2>
   <div className={styles.selector}>{(Object.keys(contractorTemplates) as Template[]).map(id=><button type="button" key={id} onClick={()=>request(id)}>Kopiraj: {contractorTemplates[id].label}</button>)}</div>
   {saved&&<div className={styles.selector}><button type="button" onClick={()=>rows?setPending("restore"):restore()}>Učitaj lokalno spremljenu kopiju</button><button type="button" onClick={()=>setRemoveSaved(true)}>Ukloni spremljenu kopiju</button></div>}
   {removeSaved&&<div className={styles.selector}><button type="button" onClick={()=>setRemoveSaved(false)}>Zadrži spremljenu</button><button type="button" onClick={clearSaved}>Potvrdi uklanjanje</button></div>}
   {saveNotice&&<p role="status">{saveNotice}</p>}
   {pending&&<div role="group" aria-label="Zamjena radne kopije"><p>Nova kopija zamijenit će samo radnu verziju. Izvornik ostaje isti.</p>
    <div className={styles.selector}><button type="button" onClick={()=>setPending(null)}>Zadrži trenutačnu kopiju</button>
    <button type="button" onClick={()=>pending==="restore"?restore():useTemplate(pending)}>Zamijeni radnu kopiju</button></div></div>}
   {notice&&<p role="status">{notice}</p>}
  </section>
  {rows&&<section className={styles.panel}><h2>Radna kopija: {contractorTemplates[template].label}</h2>
   <p>Cijene u ovom primjeru već uključuju PDV.</p>
   <div>{rows.map(row=><fieldset className={actions.fieldset} key={row.id}>
     <legend>{row.label}</legend>
     <label htmlFor={"qty-"+row.id}>Količina ({row.unit}) · {row.label}</label>
     <input id={"qty-"+row.id} inputMode="decimal" maxLength={6} value={row.quantity} onChange={e=>edit(row.id,"quantity",e.target.value)}/>
     <label htmlFor={"rate-"+row.id}>Cijena po jedinici (€) · {row.label}</label>
     <input id={"rate-"+row.id} inputMode="decimal" maxLength={10} value={row.rate} onChange={e=>edit(row.id,"rate",e.target.value)}/>
     <p>{lineCents(row)===null?"Provjeri količinu i cijenu.":money(lineCents(row)!)}</p>
   </fieldset>)}</div>
   <p role="status">{draftTotal===null?"Ukupno se ne može izračunati dok ne ispraviš označene stavke.":"Ukupno u kopiji: "+money(draftTotal)}</p>
   <p>Izvorni predložak ostaje {originalTotal===null?"bez iznosa":money(originalTotal)}.</p>
   <div className={styles.selector}><button type="button" disabled={draftTotal===null} onClick={saveLocal}>Spremi kopiju na ovom uređaju</button><button type="button" disabled={draftTotal===null||exporting} onClick={()=>void exportDemo()}>{exporting?"Pripremam PDF…":"Preuzmi ogledni PDF"}</button></div>
   {exportNotice&&<p role="status">{exportNotice}</p>}
  </section>}
  <footer><Link href="/pretplata?audience=contractor">Vidi plan Pro za izvođače →</Link></footer>
 </main>
}
