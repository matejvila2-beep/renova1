"use client";

import Link from "next/link";
import ExteriorWorkNav from "../work-nav";
import {useState} from "react";
import {useSessionField,quantity,oneOf} from "../use-session-field";

const scopes={
 cover:{name:"Zamjena pokrova",items:["Odvoz starog pokrova","Krovna folija","Oluci i limarija","Skela i zaštita"]},
 full:{name:"Kompletna obnova krova",items:["Pregled nosive konstrukcije","Obnova krovne konstrukcije","Izolacija krova","Oluci i limarija","Krovni prozori","Skela i zaštita","Odvoz otpada"]},
 leak:{name:"Sanacija prokišnjavanja",items:["Pregled mjesta prodora vode","Pregled opšava i spojeva","Pregled oluka i odvoda"]},
} as const;
const decimal=new Intl.NumberFormat("hr-HR",{maximumFractionDigits:2});
const money=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
function readQuantity(raw:string){
 const s=raw.trim().replace(",",".");
 if(!/^\d{1,5}(\.\d{1,2})?$/.test(s))return null;
 const n=Number(s);
 return n>0&&n<=10000?n:null;
}
const validScope=oneOf(["cover","full","leak"] as const);
const validRaw=quantity(readQuantity);
const validMetalRaw=quantity(readQuantity);
export default function RoofPlanner(){
 const [scope,setScope]=useSessionField<keyof typeof scopes>("krov:scope","cover",validScope);
 const [raw,setRaw]=useSessionField("krov:raw","",validRaw),[selected,setSelected]=useState<string[]>([]),[feedback,setFeedback]=useState("");
 const [metalRaw,setMetalRaw]=useSessionField("krov:metalRaw","",validMetalRaw);
 const area=readQuantity(raw), badArea=Boolean(raw.trim())&&area===null;
 const metal=readQuantity(metalRaw), badMetal=Boolean(metalRaw.trim())&&metal===null;
 const metalEstimate=metal===null?null:money.format(metal*18)+" – "+money.format(metal*38);
 const estimate=scope==="cover"&&area!==null?money.format(area*45)+" – "+money.format(area*80):null;
 const brief=badArea||badMetal?"":[
  "Upit za krov: "+scopes[scope].name,
  area===null?"Površinu krova treba potvrditi izmjerom.":"Površina krovnih ploha: "+decimal.format(area)+" m², molim potvrdu izmjere.",
  ...(metal!==null?["Ukupno označene limarije: "+decimal.format(metal)+" dužnih metara. Molim potvrdu izmjere i odvojene stavke za oluke, žljebove i opšave koje obuhvaća ponuda."]:[]),
  ...(selected.length?["Provjeriti uključuje li ponuda: "+selected.join("; ")+"."]:[]),
  "Molim odvojeno prikazati rad i materijal, navesti PDV i rok te jasno označiti što nije uključeno."
 ].join("\n");
 async function copy(){
  try{await navigator.clipboard.writeText(brief);setFeedback("Opis krova je kopiran.");}
  catch{setFeedback("Kopiranje nije uspjelo. Označi tekst i kopiraj ga ručno.");}
 }
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><div className="navlinks"><Link href="/vanjski-radovi">Vanjski radovi</Link><Link href="/kalkulator?radovi=krov">Cjenici za krov</Link></div></nav>
  <header className="pagehead"><div className="eyebrow">RENOVA · vanjski radovi</div><h1 id="glavni-sadrzaj" tabIndex={-1}>Planer krova</h1><p className="muted">Odaberi opseg, usporedi što ulazi u ponudu i pripremi opis za izvođača.</p></header>
  <ExteriorWorkNav current="krov"/>
  <div style={{marginBottom:16}}><button type="button" className="light" onClick={()=>{setScope("cover");setRaw("");setMetalRaw("");setSelected([]);setFeedback("");}}>Očisti unos</button><p className="muted" style={{margin:"6px 0 0"}}>Valjane mjere i osnovni odabiri ostaju u ovoj kartici preglednika.</p></div>
  <section className="panel" aria-labelledby="roof-scope-title">
   <h2 id="roof-scope-title">1. Što se radi?</h2>
   <div className="field"><label htmlFor="roof-scope">Opseg radova na krovu</label><select id="roof-scope" value={scope} onChange={e=>{const key=e.target.value;if(key==="cover"||key==="full"||key==="leak"){setScope(key);setSelected([]);setFeedback("");}}}>{Object.entries(scopes).map(([key,v])=><option key={key} value={key}>{v.name}</option>)}</select></div>
   <div className="field" style={{marginTop:12}}><label htmlFor="roof-area">Površina krovnih ploha (m², neobavezno)</label><input id="roof-area" type="text" inputMode="decimal" maxLength={8} placeholder="npr. 120,50" value={raw} onChange={e=>{setRaw(e.target.value);setFeedback("");}} aria-describedby="roof-area-help" aria-invalid={badArea}/></div>
   <p className="muted" id="roof-area-help">{badArea?"Upiši broj od 0,01 do 10.000 m² ili ostavi prazno.":"Upiši površinu samih krovnih ploha iz postojeće izmjere, ne kvadraturu tlocrta kuće. Ako je ne znaš, ostavi prazno."}</p>
   <div aria-live="polite">
    {scope==="cover"?<><p>Objavljeni orijentir: 45–80 €/m² bez PDV-a za skidanje starog pokrova, letvanje i novi pokrov.</p>{estimate&&<p data-testid="roof-estimate"><strong>{estimate} bez PDV-a</strong></p>}<p className="muted">Konstrukcija i izolacija nisu dio ovog izračuna. Foliju, oluke, odvoz i skelu potvrdi stavku po stavku.</p><p className="muted"><a href="https://id-lux.com/cjenik/">ID-Lux Project, cjenik iz kolovoza 2026.</a> Jedan izvor, ne tržišni prosjek ni ponuda izvođača.</p></>:scope==="full"?<p>Kompletna obnova nema ovaj raspon: traži pregled konstrukcije i odvojene stavke za konstrukciju, pokrov, izolaciju i limariju.</p>:<p>Za prokišnjavanje prvo treba utvrditi uzrok. Cijena zamjene cijelog pokrova nije primjenjiva.</p>}
   </div>
  </section>
  <section className="panel" style={{marginTop:16}} aria-labelledby="roof-metal-title">
   <h2 id="roof-metal-title">2. Limarija se računa zasebno</h2>
   <div className="field"><label htmlFor="roof-metal">Potvrđena duljina limarije (m, neobavezno)</label><input id="roof-metal" type="text" inputMode="decimal" maxLength={8} value={metalRaw} onChange={e=>{setMetalRaw(e.target.value);setFeedback("");}} aria-invalid={badMetal} aria-describedby="roof-metal-help"/></div>
   <p className="muted" id="roof-metal-help">{badMetal?"Upiši duljinu od 0,01 do 10.000 m ili ostavi prazno.":"Upiši samo potvrđene dužne metre elemenata koje želiš obuhvatiti, ne površinu krova. Ako ne znaš duljinu, ostavi prazno."}</p>
   <p className="muted">Objavljena kategorija limarije: oluci, žljebovi i opšavi, 18–38 €/m bez PDV-a prema <a href="https://id-lux.com/cjenik/">cjeniku ID-Lux Projecta</a>. Provjeri koje elemente, materijal i ugradnju izvođač uključuje.</p>
   <p data-testid="roof-metal-price" aria-live="polite">{metalEstimate?<strong>Limarija zasebno: {metalEstimate} bez PDV-a</strong>:"Limarija nije uračunata."}</p>
   <p className="muted">Ne zbraja se s procjenom pokrova. Nije ponuda izvođača.</p>
  </section>
  <section className="panel" style={{marginTop:16}} aria-labelledby="roof-brief-title"><h2 id="roof-brief-title">3. Pripremi opis za ponudu</h2>
   {scopes[scope].items.map(label=><label key={label} style={{display:"flex",alignItems:"center",gap:10,minHeight:44}}><input type="checkbox" checked={selected.includes(label)} onChange={e=>{const checked=e.target.checked;setSelected(old=>checked?[...old,label]:old.filter(s=>s!==label));setFeedback("");}}/>{label}</label>)}
   {brief&&<div className="field" style={{marginTop:16}}><label htmlFor="roof-brief">Opis krova za ponudu</label><textarea rows={7} id="roof-brief" value={brief} readOnly/></div>}
   <button type="button" className="btn light" disabled={!brief} onClick={copy} style={{marginTop:12}}>Kopiraj opis krova</button>
   <p role="status">{feedback}</p><p className="muted">Orijentir cijene ne kopira se u opis. Ništa se ne šalje automatski.</p>
  </section>
 </div></main>;
}
