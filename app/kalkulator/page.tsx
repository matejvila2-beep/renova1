"use client";
import Link from "next/link";
import HomeArrow from "../home-arrow";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {calculatorLineCents,matchesCalculatorSearch,readCalculatorQuantity} from "@/lib/calculator-planning";
import {estimateSessionKey,maxEstimateLines,matchSavedEstimate,parseSavedEstimate,type SavedEstimate} from "@/lib/calculator-session-estimate";
import {buildOsijekScopeHandoff} from "@/lib/osijek-scope-handoff";
import {buildPlannerHandoff,plannerHandoffHref,plannerHandoffKey} from "@/lib/calculator-planner-handoff";
import {appendInquiryTransfer,storeCalculatorTransfer,type CalculatorDestination} from "@/lib/calculator-project-handoff";
import ContractorPriceExamples from "./contractor-price-examples";
import DurationPreview from "./duration-preview";
import compact from "./compact.module.css";
type Benchmark={id:string;category:string;item_name:string;unit:string;region:string;price_min_eur:number;price_max_eur:number;scope:string;includes:string[];excludes:string[];source_name:string;source_url:string;source_type:string;observed_on:string;valid_until:string|null;confidence:string;sample_count:number;price_is_floor:boolean};
type EstimateLine={key:string;benchmark:Benchmark;quantity:number};
import {CROATIAN_CITIES,knownCalculatorCity} from "@/lib/calculator-cities";
const quantityFormat=new Intl.NumberFormat("hr-HR",{useGrouping:false,maximumFractionDigits:2});
const money=(n:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(n);
const date=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("hr-HR");
function confidence(v:string,n:number){if(v==="high"&&n>=10)return "Visoka pouzdanost";if(v==="medium"&&n>=3)return "Srednja pouzdanost";return "Ograničen uzorak";}
function linePrice(row:Benchmark,quantity:number) {
 const price=(rate:number)=>money(calculatorLineCents(Number(rate),quantity)/100);
 if(row.price_is_floor)return "Od "+price(row.price_min_eur);
 return Number(row.price_min_eur)===Number(row.price_max_eur)
  ?price(row.price_min_eur)
  :price(row.price_min_eur)+" – "+price(row.price_max_eur);
}
export default function Kalkulator(){
 const [rows,setRows]=useState<Benchmark[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [catalogAttempt,setCatalogAttempt]=useState(0);
 const [savedEstimate,setSavedEstimate]=useState<SavedEstimate|null>(null);
 const [saveMessage,setSaveMessage]=useState("");
 const [plannerMessage,setPlannerMessage]=useState("");
 useEffect(()=>{try{const raw=sessionStorage.getItem(estimateSessionKey);const saved=parseSavedEstimate(raw);if(saved)setSavedEstimate(saved);else if(raw)sessionStorage.removeItem(estimateSessionKey);}catch{/* Browser storage can be disabled. */}},[]);
 const [search,setSearch]=useState("");
 useEffect(()=>{const params=new URLSearchParams(window.location.search);const transferCity=knownCalculatorCity(params.get("city"));if(transferCity)setRegion(transferCity);const term=params.get("radovi");if(term&&["fasad","krov","oluk","terasa","oploč"].includes(term))setSearch(term);},[]);
 const [includeOtherAreas,setIncludeOtherAreas]=useState(false);
 const [region,setRegion]=useState("Hrvatska"),[category,setCategory]=useState("Sve kategorije"),[selected,setSelected]=useState(""),[quantity,setQuantity]=useState("1"),[estimate,setEstimate]=useState<EstimateLine[]>([]),[quantityDrafts,setQuantityDrafts]=useState<Record<string,string>>({}),[addedMessage,setAddedMessage]=useState("");
 useEffect(()=>{let active=true;(async()=>{try{const db=createClient();const {data,error}=await db.from("price_benchmarks").select("id,category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,source_name,source_url,source_type,observed_on,valid_until,confidence,sample_count,price_is_floor").eq("is_active",true).or("valid_until.is.null,valid_until.gte."+new Date().toISOString().slice(0,10)).order("observed_on",{ascending:false});if(error)throw error;if(active)setRows((data||[]) as Benchmark[]);}catch{if(active)setError("Trenutačno ne možemo učitati izvore cijena.");}finally{if(active)setLoading(false);}})();return()=>{active=false;}},[catalogAttempt]);
 const regions=useMemo(()=>Array.from(new Set(["Hrvatska",...CROATIAN_CITIES,...rows.map(r=>r.region)])).sort((a,b)=>a.localeCompare(b,"hr")),[rows]);
 const categories=useMemo(()=>["Sve kategorije",...Array.from(new Set(rows.map(r=>r.category))).sort((a,b)=>a.localeCompare(b,"hr"))],[rows]);
 const available=useMemo(()=>[...rows.filter(r=>r.region===region),...(region==="Hrvatska"?[]:rows.filter(r=>r.region==="Hrvatska")),...(includeOtherAreas?rows.filter(r=>r.region!==region&&r.region!=="Hrvatska"):[])].filter(r=>(category==="Sve kategorije"||r.category===category)&&matchesCalculatorSearch(search,r.item_name,r.category,r.region)),[rows,region,category,search,includeOtherAreas]);
 const current=available.find(r=>r.id===selected)||available[0];
 const osijekScope=buildOsijekScopeHandoff(region,estimate);
 const projectCity=CROATIAN_CITIES.some(city=>city===region)?region:"";
 const estimateRegions=Array.from(new Set(estimate.map(line=>line.benchmark.region)));
 const countEnding=estimate.length%10, lastTwo=estimate.length%100;
 const estimateItemLabel=lastTwo>=11&&lastTwo<=14?"stavki":countEnding===1?"stavka":countEnding>=2&&countEnding<=4?"stavke":"stavki";
 const estimateRegionLabel=estimateRegions.length>1?"Više područja":estimateRegions[0]||region;
 const projectHref=projectCity?"/novi-projekt?city="+encodeURIComponent(projectCity):"/novi-projekt";
 const hasLocalData=rows.some(r=>r.region===region&&(category==="Sve kategorije"||r.category===category));
 const parsedQuantity=current?readCalculatorQuantity(quantity,current.unit):null;
 useEffect(()=>setAddedMessage(""),[selected,search,category,region,includeOtherAreas]);
 const linePreview=current&&parsedQuantity!==null?linePrice(current,parsedQuantity):null;
 const totals=estimate.reduce((a,line)=>({min:a.min+calculatorLineCents(Number(line.benchmark.price_min_eur),line.quantity),max:a.max+calculatorLineCents(Number(line.benchmark.price_max_eur),line.quantity)}),{min:0,max:0});
 const hasStartingPrice=estimate.some(line=>line.benchmark.price_is_floor);
 const chartBase=totals.min||1;
 function addItem(){if(!current||parsedQuantity===null||estimate.length>=maxEstimateLines)return;const key=crypto.randomUUID();setEstimate(items=>[...items,{key,benchmark:current,quantity:parsedQuantity}]);setQuantity("1");setAddedMessage("Dodano u tvoju procjenu.");}
 function updateQuantity(key:string,unit:string,value:string){setQuantityDrafts(drafts=>({...drafts,[key]:value}));const n=readCalculatorQuantity(value,unit);if(n===null)return;setEstimate(items=>items.map(line=>line.key===key?{...line,quantity:n}:line));}
 function normalizeQuantity(key:string){setQuantityDrafts(drafts=>{const next={...drafts};delete next[key];return next;});}
 function saveEstimate(){
  if(!estimate.length)return;
  const draft:SavedEstimate={version:1,savedAt:Date.now(),region,lines:estimate.map(line=>({id:line.benchmark.id,quantity:line.quantity}))};
  try{sessionStorage.setItem(estimateSessionKey,JSON.stringify(draft));setSavedEstimate(draft);setSaveMessage("Procjena je spremljena u ovoj kartici. Ne šalje se na RENOVA račun.");}catch{setSaveMessage("Spremanje u ovoj kartici nije dostupno. I dalje možeš ispisati procjenu kao PDF.");}
 }
 function preparePlanner(){
  const handoff=buildPlannerHandoff(region,estimate);
  if(!handoff){setPlannerMessage("Popis ne stane u jednu bilješku. Smanji broj stavki ili spremi procjenu kao PDF.");return;}
  try{sessionStorage.setItem(plannerHandoffKey,JSON.stringify(handoff));window.location.assign(plannerHandoffHref);}
  catch{setPlannerMessage("Prijenos u ovoj kartici nije dostupan. Možeš spremiti procjenu kao PDF.");}
 }
 function prepareProjectTransfer(mode:CalculatorDestination){
  const draft=buildPlannerHandoff(region,estimate);
  if(!draft){setPlannerMessage("Popis je predug za prijenos. Smanji broj stavki ili spremi procjenu kao PDF.");return;}
  if(mode==="inquiry"&&!appendInquiryTransfer("",draft)){setPlannerMessage("Opis upita prima najviše 3.000 znakova. Smanji broj stavki ili koristi privatni projekt.");return;}
  try{window.location.assign(storeCalculatorTransfer(mode,draft));}
  catch{setPlannerMessage("Prijenos u ovoj kartici nije dostupan. Možeš spremiti procjenu kao PDF.");}
 }
 function restoreEstimate(){
  if(!savedEstimate||estimate.length||loading||error)return;
  const draft=parseSavedEstimate(JSON.stringify(savedEstimate));
  if(!draft){forgetEstimate("Spremljena procjena je istekla.");return;}
  const {lines,missing}=matchSavedEstimate(draft,rows);
  if(!lines.length){setSaveMessage("Stavke više nemaju aktivne cijene. Odaberi ih ponovno iz kataloga.");return;}
  setRegion(regions.includes(draft.region)?draft.region:"Hrvatska");setCategory("Sve kategorije");setSearch("");setSelected("");setQuantityDrafts({});
  setEstimate(lines.map(line=>({...line,key:crypto.randomUUID()})));
  setSaveMessage(missing?"Vraćene su samo stavke koje još imaju aktivne cijene. Provjeri što nedostaje.":"Procjena je vraćena prema trenutačno aktivnim cijenama.");
 }
 function forgetEstimate(message="Spremljena kopija je obrisana."){
  try{sessionStorage.removeItem(estimateSessionKey);setSavedEstimate(null);setSaveMessage(message);}catch{setSaveMessage("Spremljenu kopiju nije moguće obrisati u ovom pregledniku.");}
 }
 return <main className={"page calc-page "+compact.workbook}><div className="wrap">
  <nav className="nav calc-no-print"><Link className="logo" href="/"><img src="/renova-mark.svg" width="25" height="25" alt="" />RENOVA<span>.</span></Link><div className="navlinks"><Link href="/">Početna</Link><Link href={projectHref}>Novi projekt</Link><Link href="/dashboard">Moje renovacije</Link></div></nav>
  <header className={"pagehead calc-intro calc-no-print "+compact.intro}><div><div className="eyebrow">Besplatna procjena · Hrvatska</div><h1 id="glavni-sadrzaj" tabIndex={-1}>Kalkulator cijene <em>i trajanja radova.</em></h1></div><div><p className="muted">Odaberi grad, radove i količinu. Prije dodavanja provjeri izvor cijene i što je uključeno.</p><p className="muted"><Link href="/renovacija-po-gradovima" style={{textDecoration:"underline"}}>Vodič po gradovima: Osijek, Zagreb, Split i Rijeka ↗</Link></p><div className="calc-actions calc-no-print"><a className="btn light" href="#calc-duration-title" onClick={()=>{const panel=document.getElementById("calc-duration-panel");if(panel instanceof HTMLDetailsElement)panel.open=true;}}>Procijeni trajanje <HomeArrow direction="down"/></a><Link className="btn light" href="/vanjski-radovi">Fasada i vanjski radovi <HomeArrow /></Link></div></div></header>
  {error&&<div className="notice error" role="status">{error} <button type="button" className="light" onClick={()=>{setLoading(true);setError("");setCatalogAttempt(n=>n+1);}}>Pokušaj ponovno</button></div>}
  <div className="calc-shell" aria-busy={loading}>
   <section className="calc-main"><div className="panel"><h2 style={{fontFamily:"Manrope",marginTop:0}}><span className={compact.index}>01</span> Odaberi područje i vrstu radova</h2>
    <div className="calc-toolbar"><div className="field"><label htmlFor="calc-region">Grad / područje</label><select id="calc-region" value={region} onChange={e=>{setRegion(e.target.value);setSelected("");}} disabled={loading||!regions.length}>{regions.map(v=><option key={v}>{v}</option>)}</select></div><div className="field"><label htmlFor="calc-category">Kategorija radova</label><select id="calc-category" value={category} onChange={e=>{setCategory(e.target.value);setSelected("");}}>{categories.map(v=><option key={v}>{v}</option>)}</select></div></div>
    <div className="field" style={{marginTop:16}}><label htmlFor="calc-search">Pretraži radove</label><input id="calc-search" type="search" maxLength={80} placeholder="Npr. pločice, utičnica ili laminat" value={search} onChange={e=>{setSearch(e.target.value);setSelected("");}} disabled={loading||!!error}/></div>
    <label className={compact.check}><input type="checkbox" checked={includeOtherAreas} onChange={e=>{setIncludeOtherAreas(e.target.checked);setSelected("");}} disabled={loading||!!error}/> Uključi cjenike iz drugih gradova</label>
    {loading?<p className="muted" role="status">Učitavam aktivne cjenike i provjerene izvore…</p>:error?null:available.length===0?<div className="notice"><strong>{search.trim()?"Nema rezultata za ovaj pojam.":"Nema aktivnog cjenika za ovaj odabir."}</strong><p className="muted">{search.trim()?"Probaj kraći pojam, drugu kategoriju ili grad.":"Trenutačno nema odgovarajućeg lokalnog ni nacionalnog zapisa."}</p>{search.trim()&&<button type="button" className="light" onClick={()=>setSearch("")}>Obriši pretragu</button>}</div>:<>
     {!hasLocalData&&region!=="Hrvatska"&&<div className="notice" role="status">Za {region} nemamo lokalni zapis u ovoj kategoriji. Cijene iz drugih područja i nacionalne reference nisu lokalno potvrđene.</div>}
     <div className="field" style={{marginTop:16}}><label htmlFor="calc-item">Stavka radova</label><select id="calc-item" value={current?.id||""} onChange={e=>setSelected(e.target.value)}>{available.map(r=><option key={r.id} value={r.id}>{r.item_name} · {r.region==="Hrvatska"?"Nacionalni podatak":r.region}</option>)}</select></div>
     {current&&<div className="calc-data-card" style={{marginTop:16}}><div className="eyebrow">{current.category} · {current.region==="Hrvatska"?"Nacionalna referenca":current.region}</div><h2 style={{fontFamily:"Manrope",fontSize:22,margin:"8px 0"}}>{current.item_name}</h2>
      {current.price_is_floor?<div><div className="calc-muted">Početna objavljena cijena</div><div className="calc-price">Od {money(Number(current.price_min_eur))} <span style={{fontSize:14,fontWeight:600}}>/{current.unit}</span></div></div>:Number(current.price_min_eur)===Number(current.price_max_eur)?<div><div className="calc-muted">Objavljena cijena</div><div className="calc-price">{money(Number(current.price_min_eur))} <span style={{fontSize:14,fontWeight:600}}>/{current.unit}</span></div></div>:<div className="calc-data-grid"><div><div className="calc-muted">Donja objavljena cijena</div><div className="calc-price">{money(Number(current.price_min_eur))} <span style={{fontSize:14,fontWeight:600}}>/{current.unit}</span></div></div><div><div className="calc-muted">Gornja objavljena cijena</div><div className="calc-price">{money(Number(current.price_max_eur))} <span style={{fontSize:14,fontWeight:600}}>/{current.unit}</span></div></div></div>}
      <details className={compact.disclosure}><summary>Izvor cijene i što je uključeno</summary><p className="calc-muted">{current.scope}</p>
      <div className="calc-actions" style={{margin:"10px 0"}}><span className="calc-tag">{confidence(current.confidence,current.sample_count)}</span><span className="calc-tag">{current.sample_count} {current.sample_count===1?"uzorak":"uzoraka"}</span><span className="calc-tag">Zabilježeno: {date(current.observed_on)}</span></div>
      <div className="calc-data-grid"><div><strong>Uključeno u cijenu</strong><p className="calc-muted">{current.includes?.length?current.includes.join(", "):"Nije specificirano u izvoru."}</p></div><div><strong>Nije uključeno / provjeriti</strong><p className="calc-muted">{current.excludes?.length?current.excludes.join(", "):"Nije specificirano u izvoru."}</p></div></div>
      <p className="calc-source"><a href={current.source_url} target="_blank" rel="noreferrer">Izvor: {current.source_name} ↗</a></p>{current.valid_until&&<p className="calc-muted">Vrijedi do: {date(current.valid_until)}</p>}</details>
      {current.region!==region&&region!=="Hrvatska"&&<p className="notice">{current.region==="Hrvatska"?"Ovo je nacionalni orijentir":`Ovo je cjenik za područje ${current.region}`}, ne lokalno potvrđena cijena za {region}.</p>}
     </div>}
     {current&&<><div className="calc-toolbar" style={{marginTop:16}}><div className="field"><label htmlFor="calc-quantity">Količina ({current.unit})</label><input id="calc-quantity" inputMode="decimal" maxLength={10} value={quantity} aria-invalid={parsedQuantity===null&&quantity!==""} onChange={e=>{setQuantity(e.target.value);setAddedMessage("");}}/></div><div style={{display:"flex",alignItems:"end"}}><button type="button" onClick={addItem} disabled={parsedQuantity===null||estimate.length>=maxEstimateLines} style={{width:"100%"}}><span aria-hidden="true">＋</span> Dodaj u procjenu</button></div></div>
     <div className={compact.inlinePreview} hidden={estimate.length===0||!!addedMessage} role="status">{linePreview&&<>Za ovu količinu <strong>{linePreview}</strong></>}</div>
     {parsedQuantity===null&&quantity!==""&&<p className="calc-muted">Unesi pozitivnu količinu. Za komade koristi cijeli broj, a za površinu npr. 4,5.</p>}{estimate.length>=maxEstimateLines&&<p className="calc-muted">Za ovu procjenu možeš dodati najviše {maxEstimateLines} stavki.</p>}{addedMessage&&<p className="calc-added-feedback" role="status">{addedMessage} {estimate.length>0&&<a className={compact.jump} href="#calc-estimate">Otvori pregled procjene <HomeArrow direction="down"/></a>}</p>}</>}
    </>}
   </div></section>

   <aside id="calc-estimate" tabIndex={-1} className="calc-side"><div className="panel calc-estimate"><h2 className="calc-no-print" style={{fontFamily:"Manrope",margin:"8px 0 4px"}}><span className={compact.index}>02</span> Pregled procjene</h2><h2 className="calc-print-only calc-document-title">RENOVA · Informativna procjena renovacije</h2><p className="calc-muted">{estimate.length} {estimateItemLabel} · {estimateRegionLabel}</p>
    {estimate.length===0?<div className={compact.preview}>
      {current&&!error&&!loading?<div className={compact.paper}>
       <div className="eyebrow">Pregled stavke · {current.region}</div>
       <h3>{current.item_name}</h3>
       <div role="status" aria-atomic="true">
        {linePreview&&parsedQuantity!==null?<><span>Za {quantityFormat.format(parsedQuantity)} {current.unit}</span>
        <strong key={linePreview} className="estimate-amount">{linePreview}</strong></>:<span>Za izračun upiši ispravnu količinu.</span>}
       </div>
       <p>Izvor: {current.source_name} · {date(current.observed_on)}</p>
      </div>:null}
      <p>Još nema stavki. Odaberi radove i dodaj ih u procjenu.</p>
     </div>:<><div>{estimate.map(line=><div className="calc-estimate-row" key={line.key}><div><strong>{line.benchmark.item_name}</strong><div className="calc-muted">{line.benchmark.region} · {quantityFormat.format(line.quantity)} {line.benchmark.unit}</div><div className="calc-print-only calc-print-evidence"><p>Izvor: <a href={line.benchmark.source_url}>{line.benchmark.source_name}</a> · Zabilježeno: {date(line.benchmark.observed_on)}</p>{(line.benchmark.includes?.length??0)>0&&<p>Uključeno: {line.benchmark.includes.join(", ")}.</p>}{(line.benchmark.excludes?.length??0)>0&&<p>Nije uključeno / provjeriti: {line.benchmark.excludes.join(", ")}.</p>}</div><div className="field calc-no-print" style={{marginTop:8}}><label htmlFor={"qty-"+line.key}>Količina ({line.benchmark.unit})</label><input id={"qty-"+line.key} inputMode="decimal" maxLength={10} value={quantityDrafts[line.key]??quantityFormat.format(line.quantity)} onChange={e=>updateQuantity(line.key,line.benchmark.unit,e.target.value)} onBlur={()=>normalizeQuantity(line.key)}/></div><button className="light calc-no-print" type="button" onClick={()=>{setEstimate(items=>items.filter(x=>x.key!==line.key));setAddedMessage("");}} style={{marginTop:8}}>Ukloni stavku</button></div><strong>{linePrice(line.benchmark,line.quantity)}</strong></div>)}</div>
     <details className={compact.disclosure+" calc-no-print"}><summary>Raspodjela troškova</summary><section aria-label="Vizualni pregled troškova"><p className="calc-muted">Udio svake stavke u zbroju donjih / početnih cijena. Graf se temelji isključivo na odabranim cjenovnim zapisima.</p><div style={{display:"grid",gap:13,marginTop:14}}>{estimate.map(line=>{const cents=calculatorLineCents(Number(line.benchmark.price_min_eur),line.quantity);const share=cents/chartBase*100;return <div key={"chart-"+line.key}><div style={{display:"flex",justifyContent:"space-between",gap:10,fontSize:13,marginBottom:5}}><strong>{line.benchmark.item_name}</strong><span>{Math.round(share)}%</span></div><div style={{height:11,background:"#edf1e9",borderRadius:99,overflow:"hidden"}}><div style={{height:"100%",width:share+"%",background:"#42654a",borderRadius:99}}/></div><div className="calc-muted">{money(cents/100)} · {quantityFormat.format(line.quantity)} {line.benchmark.unit}</div></div>})}</div></section></details>
     <div className={"calc-total "+compact.summary}>{hasStartingPrice?<><div><div className="calc-muted">Zbroj objavljenih početnih / donjih cijena</div><div className="calc-price"><span className="estimate-amount" data-estimate-amount key={totals.min}>Od {money(totals.min/100)}</span></div></div><p className="calc-muted">Najmanje jedna stavka ima samo početnu cijenu bez objavljene gornje granice. Zato ne prikazujemo lažnu maksimalnu procjenu.</p></>:totals.min===totals.max?<><div className="calc-muted">Zbroj objavljenih cijena</div><div className="calc-price"><span className="estimate-amount" data-estimate-amount key={totals.min}>{money(totals.min/100)}</span></div><p className="calc-muted">Orijentir za odabrane stavke, ne konačna ponuda. Provjeri rad, materijal i PDV u svakom izvoru.</p></>:<><div className="calc-total-grid"><div><div className="calc-muted">Niža procjena</div><div className="calc-price"><span className="estimate-amount" data-estimate-amount key={totals.min}>{money(totals.min/100)}</span></div></div><div><div className="calc-muted">Viša procjena</div><div className="calc-price"><span className="estimate-amount" data-estimate-amount key={totals.max}>{money(totals.max/100)}</span></div></div></div><p className="calc-muted">Iznosi su orijentacijski i mogu imati različit obuhvat radova, PDV-a i materijala. Provjeri detalje svake stavke prije usporedbe.</p></>}</div>
     <section className="calc-no-print" aria-label="Nastavi s procjenom" style={{marginTop:16}}>
      <h3 id="calc-project-choices" tabIndex={-1} style={{margin:"0 0 6px",scrollMarginTop:96}}>Što želiš dalje?</h3>
      <p className="calc-muted" style={{margin:"0 0 10px"}}>Prenesi radove i količine bez cijena. Ništa se ne sprema niti šalje bez tvoje potvrde.</p>
      <div className="calc-actions"><button type="button" onClick={()=>prepareProjectTransfer("inquiry")}>Pripremi upit izvođaču <HomeArrow direction="right"/></button><button type="button" className="light" onClick={()=>prepareProjectTransfer("private")}>Spremi u privatni projekt</button></div>
     </section>
     {plannerMessage&&<p className="calc-muted calc-no-print" role="status">{plannerMessage}</p>}
     <div className="calc-actions calc-no-print" style={{marginTop:14}}><button className="light" type="button" onClick={preparePlanner}>Prenesi u privatni planer</button><button className="light" type="button" onClick={()=>window.print()}>Ispiši / Spremi kao PDF</button><button className="light" type="button" onClick={()=>{setEstimate([]);setQuantityDrafts({});setAddedMessage("");setSaveMessage("");}}>Očisti procjenu</button></div>
   {osijekScope&&<div className="calc-no-print" style={{margin:"12px 0 16px",padding:14,background:"#edf4e9",borderRadius:12}}>
     <p style={{margin:"0 0 8px"}}><strong>Pilot · kupaonica u Osijeku</strong></p>
     <p className="calc-muted">Prenesi odabrane kupaonske radove i količine u opis za izvođače. Cijene, izvori i ostali radovi ostaju ovdje. Bez računa i bez slanja.</p>
     <Link href={osijekScope.href} className="btn light" prefetch={false}>Pregledaj opseg kupaonice ↗</Link>
   </div>}
     <div className="calc-print-only" style={{marginTop:20}}><p>Područja cjenovnih referenci: {estimateRegions.join(", ")} · Datum izrade: {new Date().toLocaleDateString("hr-HR")}</p><p>Procjena nije ponuda izvođača niti jamstvo konačne cijene.</p></div>
    </>}
    <div className="calc-no-print">
     <div className="calc-actions" style={{marginTop:12}}>
      {estimate.length>0&&<button className="light" type="button" onClick={saveEstimate}>{savedEstimate?"Zamijeni spremljenu procjenu":"Spremi u ovoj kartici"}</button>}
      {savedEstimate&&estimate.length===0&&<button className="light" type="button" disabled={loading||!!error} onClick={restoreEstimate}>Vrati spremljenu procjenu</button>}
      {savedEstimate&&<button className="light" type="button" onClick={()=>forgetEstimate()}>Obriši spremljenu kopiju</button>}
     </div>
     {savedEstimate&&estimate.length>0&&<p className="calc-muted">Za povrat spremljene kopije prvo očisti otvorenu procjenu.</p>}
     {saveMessage&&<p className="calc-muted" role="status">{saveMessage}</p>}
    </div>
   </div></aside>
  </div>
   <ContractorPriceExamples/>
   <DurationPreview/>
   <details className={compact.disclosure+" "+compact.standalone+" calc-no-print"}><summary>Kako čitati procjenu</summary><div className="list"><div className="item"><div><strong>Raspon, ne obećanje cijene</strong><p className="muted">Ukupni iznos je zbroj donjih i gornjih granica iz objavljenih izvora. Konačnu cijenu potvrđuje izvođač nakon pregleda prostora.</p></div></div><div className="item"><div><strong>Regionalna i nacionalna cijena nisu isto</strong><p className="muted">Lokalni podaci imaju jasno označeno područje. Nacionalni podaci služe samo kao usporedba.</p></div></div><div className="item"><div><strong>Uzorak je važan</strong><p className="muted">Jedan javni izvor nije isto što i deset prihvaćenih ponuda. Zato prikazujemo broj uzoraka i razinu pouzdanosti.</p></div></div></div></details>
  <section className="panel calc-no-print" aria-labelledby="calc-next-title" style={{marginTop:22}}>
   <div className="eyebrow">Sljedeći korak</div><h2 id="calc-next-title">Od procjene do projekta</h2>
   <p className="muted">{projectCity?<>Prenijet ćemo grad <strong>{projectCity}</strong>. </>:null}Iznos procjene ne prenosi se u projekt. Ako joj se želiš vratiti, spremi je u ovoj kartici ili kao PDF prije nastavka. U projektu sam postavljaš budžet.</p>
   {estimate.length>0?<a className="btn lime" href="#calc-project-choices" onClick={()=>document.getElementById("calc-project-choices")?.focus({preventScroll:true})}>Nastavi s ovim radovima ↑</a>:<Link className="btn lime" href={projectHref}>Pripremi projekt <HomeArrow /></Link>}
  </section>
  <style jsx>{`
   .estimate-amount{display:inline-block;font-variant-numeric:tabular-nums}
   @media screen and (prefers-reduced-motion:no-preference){
    .estimate-amount{animation:estimate-value-in .16s cubic-bezier(.2,.8,.25,1) both}
    @keyframes estimate-value-in{from{transform:translateY(3px);opacity:.82}to{transform:none;opacity:1}}
   }
  `}</style>
 </div></main>;
}
