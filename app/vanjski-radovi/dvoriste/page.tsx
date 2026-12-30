"use client";

import Link from "next/link";
import ExteriorWorkNav from "../work-nav";
import {useState} from "react";
import {useSessionField,quantity,oneOf} from "../use-session-field";

const choices={complete:"Betonski opločnici s pripremom i rubnjacima", ready:"Popločenje na postojećoj podlozi", uncertain:"Podlogu i opseg još treba pregledati"} as const;
const format=new Intl.NumberFormat("hr-HR",{maximumFractionDigits:2});
const money=new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"});
function read(raw:string){
 const s=raw.trim().replace(",",".");
 if(!/^\d{1,5}(\.\d{1,2})?$/.test(s))return null;
 const n=Number(s);
 return n>0&&n<=10000?n:null;
}
const validScope=oneOf(["complete","ready","uncertain"] as const);
const validRaw=quantity(read);
const validAccess=oneOf(["","walk","car"] as const);
const validWater=(x:unknown):x is boolean=>typeof x==="boolean";
export default function Yard(){
 const [scope,setScope]=useSessionField<keyof typeof choices>("dvoriste:scope","uncertain",validScope);
 const [raw,setRaw]=useSessionField("dvoriste:raw","",validRaw),[access,setAccess]=useSessionField<string>("dvoriste:access","",validAccess),[water,setWater]=useSessionField("dvoriste:water",false,validWater),[feedback,setFeedback]=useState("");
 const area=read(raw),invalid=!!raw.trim()&&area===null;
 const estimate=scope==="complete"&&area!==null?money.format(area*30)+" – "+money.format(area*58):null;
 const brief=invalid?"":[
  "Upit za popločenje dvorišta: "+choices[scope],
  area===null?"Površinu potvrdite izmjerom.":"Izmjerena površina: "+format.format(area)+" m².",
  ...(access?["Uporaba površine: "+(access==="car"?"prilaz za vozila.":"pješačka površina.")]:[]),
  ...(water?["Molim da odvodnju i pad prema odvodu navedete zasebno."]:[]),
  "Molim navesti jesu li uključeni priprema podloge, rubnjaci, odvoz i PDV."
 ].join("\n");
 async function copy(){
  try{await navigator.clipboard.writeText(brief);setFeedback("Opis popločenja je kopiran.");}
  catch{setFeedback("Kopiranje nije uspjelo. Označi tekst i kopiraj ga ručno.");}
 }
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><div className="navlinks"><Link href="/vanjski-radovi">Vanjski radovi</Link></div></nav>
  <header className="pagehead"><div className="eyebrow">RENOVA · vanjski radovi</div><h1 id="glavni-sadrzaj" tabIndex={-1}>Planer popločenja dvorišta</h1><p className="muted">Razdvoji same opločnike, pripremu i odvodnju prije nego usporediš dvije ponude.</p></header>
  <ExteriorWorkNav current="dvoriste"/>
  <div style={{marginBottom:16}}><button type="button" className="light" onClick={()=>{setScope("uncertain");setRaw("");setAccess("");setWater(false);setFeedback("");}}>Očisti unos</button><p className="muted" style={{margin:"6px 0 0"}}>Valjane mjere i osnovni odabiri ostaju u ovoj kartici preglednika.</p></div>
  <section className="panel" aria-labelledby="yard-input"><h2 id="yard-input">Površina i opseg</h2>
   <div className="field"><label htmlFor="yard-scope">Opseg popločenja</label><select id="yard-scope" value={scope} onChange={e=>{const x=e.target.value;if(x==="complete"||x==="ready"||x==="uncertain"){setScope(x);setFeedback("");}}}>{Object.entries(choices).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
   <div className="field" style={{marginTop:12}}><label htmlFor="yard-area">Izmjerena površina (m², neobavezno)</label><input id="yard-area" type="text" inputMode="decimal" maxLength={8} value={raw} onChange={e=>{setRaw(e.target.value);setFeedback("");}} aria-invalid={invalid} aria-describedby="yard-area-help"/></div>
   <p className="muted" id="yard-area-help">{invalid?"Upiši broj od 0,01 do 10.000 m² ili ostavi prazno.":"Upiši površinu koju popločavaš. Ako ju još ne znaš, ostavi prazno i sastavi opis za izmjeru."}</p>
   <div className="field"><label htmlFor="yard-use">Namjena površine (neobavezno)</label><select id="yard-use" value={access} onChange={e=>{setAccess(e.target.value);setFeedback("");}}><option value="">Nije odabrano</option><option value="walk">Pješačka površina</option><option value="car">Prilaz za vozila</option></select></div>
   <label style={{display:"flex",gap:10,alignItems:"center",minHeight:44}}><input type="checkbox" checked={water} onChange={e=>{setWater(e.target.checked);setFeedback("");}}/> Zatraži zasebnu stavku za odvodnju</label>
   <div aria-live="polite">
   {scope==="complete"?<><p>Orijentir: 30–58 €/m² bez PDV-a za betonske opločnike s pripremom podloge i rubnjacima. Odvodnja nije dio izračuna.</p>{estimate&&<p data-testid="yard-price"><strong>{estimate} bez PDV-a</strong></p>}<p className="muted"><a href="https://id-lux.com/cjenik/">ID-Lux Project, cjenik iz kolovoza 2026.</a> Jedan objavljeni cjenik, ne konačna ponuda ni tržišni prosjek.</p></>:<p className="muted">Za ovaj opseg ne prikazujemo cijenu kompletnog popločenja. Prvo potvrdi stanje podloge i opseg.</p>}
   </div>
  </section>
  <section className="panel" style={{marginTop:16}} aria-labelledby="yard-output"><h2 id="yard-output">Opis za ponudu</h2>
  {brief&&<div className="field"><label htmlFor="yard-brief">Opis popločenja za ponudu</label><textarea rows={7} id="yard-brief" value={brief} readOnly/></div>}
  <button type="button" className="btn light" onClick={copy} disabled={!brief} style={{marginTop:12}}>Kopiraj opis popločenja</button><p role="status">{feedback}</p>
  <p className="muted">Orijentir cijene ne kopira se u opis. Ništa se ne šalje automatski.</p></section>
 </div></main>;
}
