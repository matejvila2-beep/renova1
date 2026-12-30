"use client";

import Link from "next/link";
import ExteriorWorkNav from "./work-nav";
import {useState} from "react";
import {useSessionField,quantity,oneOf,listOf} from "./use-session-field";

const scope = ["Skela i zaštita okoline","Priprema i popravak podloge","Toplinska izolacija i završna obrada","Špalete i prozorske klupčice","Podnožje fasade (sokl)","Odvoz otpada"] as const;
const systems = {eps:{name:"EPS 10–15 cm",min:45,max:75}, wool:{name:"Kamena vuna",min:60,max:120}} as const;
const euro = new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR",maximumFractionDigits:2});
function priceRange(qty:number,min:number,max:number){return euro.format(qty*min)+" – "+euro.format(qty*max);}
const format = new Intl.NumberFormat("hr-HR",{maximumFractionDigits:2});
function area(raw:string) {
 const value=raw.trim().replace(",",".");
 if(!/^\d{1,5}(\.\d{1,2})?$/.test(value))return null;
 const n=Number(value);
 return n<=10000?n:null;
}
const validGross=quantity(area);
const validOpenings=quantity(area,true);
const validSystem=oneOf(["eps","wool"] as const);
const validBillingArea=quantity(area);
const validScaffoldArea=quantity(area);
const validSelected=listOf(scope);
export default function ExteriorWork(){
 const [gross,setGross]=useSessionField("fasada:gross","",validGross),[openings,setOpenings]=useSessionField("fasada:openings","",validOpenings);
 const [system,setSystem]=useSessionField<keyof typeof systems>("fasada:system","eps",validSystem);
 const [billingArea,setBillingArea]=useSessionField("fasada:billingArea","",validBillingArea),[scaffoldArea,setScaffoldArea]=useSessionField("fasada:scaffoldArea","",validScaffoldArea);
 const rate=systems[system], bill=area(billingArea), scaffold=area(scaffoldArea);
 const envelope=bill!==null&&bill>0?priceRange(bill,rate.min,rate.max):null;
 const scaffoldPrice=scaffold!==null&&scaffold>0?priceRange(scaffold,6,13):null;
 const [selected,setSelected]=useSessionField("fasada:selected",[] as string[],validSelected),[feedback,setFeedback]=useState("");
 const whole=area(gross), holes=openings.trim()?area(openings):0;
 const valid=whole!==null&&whole>0&&holes!==null&&holes<whole;
 const net=valid?format.format(Math.round((whole-holes)*100)/100):null;
 const invalid=!!(gross.trim()||openings.trim())&&!valid;
 const brief=net===null?"":[
  "Upit za fasaderske radove",
  "Bruto površina: "+format.format(whole!)+" m²; otvori: "+format.format(holes!)+" m².",
  "Okvirna neto površina: "+net+" m². Molim potvrdu izmjere i načina obračuna otvora.",
  ...(selected.length?["Stavke za ponudu: "+selected.join("; ")+"."]:[]),
  "Molim odvojeno iskazati rad i materijal te navesti uključuje li ponuda PDV, rok i što nije uključeno."
 ].join("\n");
 async function copy(){
  if(!brief)return;
  try{await navigator.clipboard.writeText(brief);setFeedback("Opis fasade je kopiran.");}
  catch{setFeedback("Kopiranje nije uspjelo. Označi tekst i kopiraj ga ručno.");}
 }
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><div className="navlinks"><Link href="/kalkulator">Kalkulator</Link></div></nav>
  <header className="pagehead"><div className="eyebrow">RENOVA · vanjski radovi</div>
  <h1 id="glavni-sadrzaj" tabIndex={-1}>Fasada i vanjski radovi</h1><p className="muted">Pripremi površinu i opseg radova prije nego što tražiš ponude.</p></header>
  <ExteriorWorkNav current="fasada"/>
  <div style={{marginBottom:16}}><button type="button" className="light" onClick={()=>{setGross("");setOpenings("");setSystem("eps");setBillingArea("");setScaffoldArea("");setSelected([]);setFeedback("");}}>Očisti unos</button><p className="muted" style={{margin:"6px 0 0"}}>Valjane mjere i osnovni odabiri ostaju u ovoj kartici preglednika.</p></div>
  <section className="panel" aria-labelledby="fasada-mjera"><h2 id="fasada-mjera">1. Procijeni površinu fasade</h2>
   <p className="muted">Zbroji površine vanjskih zidova, uključujući zabate ako ih obnavljaš. Zasebno zbroji vrata i prozore koje želiš oduzeti.</p>
   <div className="field"><label htmlFor="exterior-gross">Ukupno zidovi (m²)</label><input id="exterior-gross" name="gross" type="text" inputMode="decimal" maxLength={8} placeholder="npr. 120,50" value={gross} onChange={e=>{setGross(e.target.value);setFeedback("");}}/></div>
   <div className="field" style={{marginTop:12}}><label htmlFor="exterior-openings">Prozori i vrata (m², neobavezno)</label><input id="exterior-openings" name="openings" type="text" inputMode="decimal" maxLength={8} placeholder="npr. 18,25" value={openings} onChange={e=>{setOpenings(e.target.value);setFeedback("");}}/></div>
   <div aria-live="polite" style={{marginTop:16}}>
    {net!==null?<strong>Okvirna neto površina: {net} m²</strong>:invalid?<p className="muted">Upiši površinu zidova veću od nule. Otvori moraju biti manji od zidova. Oba polja primaju do 10.000 m² i najviše dvije decimale.</p>:null}
   </div>
   <p className="muted">Ovo nije obračunska površina ponude. Izvođač treba potvrditi izmjeru i kako obračunava otvore i špalete.</p>
  </section>
  <section className="panel" style={{marginTop:16}} aria-labelledby="fasada-opseg"><h2 id="fasada-opseg">2. Odaberi stavke za ponudu</h2>
   {scope.map(label=><label key={label} style={{display:"flex",alignItems:"center",gap:10,minHeight:44}}><input type="checkbox" checked={selected.includes(label)} onChange={e=>{const checked=e.target.checked;setSelected(checked?[...selected,label]:selected.filter(s=>s!==label));setFeedback("");}}/>{label}</label>)}
   {brief&&<div className="field" style={{marginTop:16}}><label htmlFor="exterior-brief">Opis fasade za ponudu</label><textarea rows={7} id="exterior-brief" value={brief} readOnly/></div>}
   <button type="button" className="btn light" disabled={!brief} onClick={copy} style={{marginTop:12}}>Kopiraj opis fasade</button>
   <p role="status">{feedback}</p><p className="muted">Ništa se ne šalje izvođaču i ne stvara se javni upit. Raspon iz cjenika ispod nije dio kopiranog opisa.</p>
  </section>
  <section className="panel" style={{marginTop:16}} aria-labelledby="fasada-cijene">
   <h2 id="fasada-cijene">3. Izračunaj orijentacijski budžet</h2>
   <p className="muted">Koristi obračunsku površinu iz izmjere ili ponude. Za radnu simulaciju možeš prepisati neto površinu iz prvog koraka, ali izvođač može drukčije obračunati otvore.</p>
   <div className="field"><label htmlFor="exterior-system">Vrsta fasade</label><select id="exterior-system" value={system} onChange={e=>setSystem(e.target.value==="wool"?"wool":"eps")}>{Object.entries(systems).map(([key,v])=><option key={key} value={key}>{v.name}</option>)}</select></div>
   <p className="muted">{rate.min}–{rate.max} €/m² bez PDV-a. Rad i materijal za kompletan sustav, uključujući izolaciju i završnu žbuku. Skela nije uključena.</p>
   <div className="field"><label htmlFor="exterior-billing">Obračunska površina fasade (m²)</label><input id="exterior-billing" type="text" inputMode="decimal" maxLength={8} value={billingArea} onChange={e=>setBillingArea(e.target.value)}/></div>
   <p data-testid="exterior-envelope" aria-live="polite">{envelope?<strong>Fasadni sustav: {envelope} bez PDV-a</strong>:billingArea.trim()?"Upiši površinu veću od nule, do 10.000 m².":null}</p>
   <div className="field"><label htmlFor="exterior-scaffold">Obračunska površina skele (m², neobavezno)</label><input id="exterior-scaffold" type="text" inputMode="decimal" maxLength={8} value={scaffoldArea} onChange={e=>setScaffoldArea(e.target.value)}/></div>
   <p className="muted">Skela se mjeri zasebno. Cjenik navodi 6–13 €/m² za montažu i demontažu do 30 dana, do visine 10 m.</p>
   <p data-testid="exterior-scaffold-price" aria-live="polite">{scaffoldPrice?<strong>Skela zasebno: {scaffoldPrice} bez PDV-a</strong>:scaffoldArea.trim()?"Upiši površinu veću od nule, do 10.000 m².":"Skela nije uračunata."}</p>
   <p className="muted">Provjeri jesu li uključeni popravci podloge, klupčice, špalete, sokl i odvoz. Nisu uračunati u ovaj izračun.</p>
   <p className="muted"><a href="https://id-lux.com/cjenik/">ID-Lux Project, objavljeni cjenik (kolovoz 2026.)</a>. Jedan izvor, ne tržišni prosjek, lokalna cijena ni ponuda izvođača.</p>
  </section>
  <section className="panel" style={{marginTop:16}} aria-labelledby="exterior-other"><h2 id="exterior-other">Cjenici vanjskih radova</h2><p className="muted">Otvori pretragu aktivnih cjenika. Ako nema provjerene stavke za područje, kalkulator to prikazuje.</p>
    <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{[["Fasada","fasad"],["Krov","krov"],["Oluci","oluk"],["Terasa","terasa"],["Popločenje dvorišta","oploč"]].map(([label,term])=><Link className="btn light" key={term} href={"/kalkulator?radovi="+encodeURIComponent(term)}>{label}</Link>)}</div>
  </section>
 </div></main>;
}
