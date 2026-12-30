"use client";
import {useEffect,useState} from "react";
import Findings,{type ComparisonFindings} from "./comparison-findings";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {resolveEntitlement} from "@/lib/plan-catalog-data";
type Saved={id:string;file_name:string;total_eur:number};
type Line={name:string;unit:string;quantity:string;scope:string;material:string;amount:string;vat_mode:string;vat_rate:string};
type Result=ComparisonFindings&{total_a:number;total_b:number;gross_a:number|null;gross_b:number|null;unmatched:number;duplicate_count:number;scope_matches:boolean;totals_match:boolean;manual_only:boolean};
const empty=():Line=>({name:"",unit:"m²",quantity:"1",scope:"",material:"unknown",amount:"",vat_mode:"unknown",vat_rate:""});
const eur=(n:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(n);
export default function ExternalPremiumCompare({projectId,userId,rows}:{projectId:string;userId:string;rows:Saved[]}){
 const [active,setActive]=useState(false),[ready,setReady]=useState(false),[a,setA]=useState(""),[b,setB]=useState(""),[la,setLa]=useState<Line[]>([empty()]),[lb,setLb]=useState<Line[]>([empty()]),[confirmed,setConfirmed]=useState(false),[scopeConfirmed,setScopeConfirmed]=useState(false),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let mounted=true;void createClient().from("client_subscriptions").select("plan,status,current_period_end").eq("client_id",userId).maybeSingle().then(({data,error})=>{if(mounted){setActive(!error&&resolveEntitlement("client",data)==="active");setReady(true);}});return()=>{mounted=false;};},[userId]);
 function clear(){setResult(null);setError("");}
 async function compare(e:React.FormEvent){e.preventDefault();clear();setBusy(true);try{
 const convert=(lines:Line[])=>lines.map(l=>({...l,quantity:Number(l.quantity.replace(",",".")),amount:Number(l.amount.replace(",",".")),vat_rate:l.vat_rate===""?null:Number(l.vat_rate)}));
 const {data,error}=await createClient().rpc("save_external_quote_comparison",{p_project:projectId,p_a:a,p_b:b,p_lines_a:convert(la),p_lines_b:convert(lb),p_totals_gross_confirmed:confirmed,p_scope_confirmed:scopeConfirmed});
 if(error||!data)throw new Error("Provjeri unesene stavke i aktivan Premium paket.");
 setResult(data as Result);window.dispatchEvent(new Event("renova-comparison-saved"));
 }catch(e){setError(e instanceof Error?e.message:"Usporedba nije dostupna.");}finally{setBusy(false);}}
 function fields(label:string,id:string,setId:(s:string)=>void,lines:Line[],setLines:(l:Line[])=>void,other:string){return <fieldset disabled={busy} style={{border:"1px solid var(--line)",padding:12,borderRadius:12,minWidth:0}}>
  <legend>Ponuda {label}</legend><label>Datoteka<select aria-label="Datoteka" required value={id} onChange={e=>{setId(e.target.value);setLines([empty()]);setConfirmed(false);setScopeConfirmed(false);clear();}}><option value="">Odaberi spremljenu ponudu</option>{rows.filter(r=>r.id!==other).map(r=><option key={r.id} value={r.id}>{r.file_name} · {eur(r.total_eur)}</option>)}</select></label>
  {lines.map((l,i)=>{const change=(key:keyof Line,value:string)=>{clear();setScopeConfirmed(false);setConfirmed(false);setLines(lines.map((x,j)=>j===i?{...x,[key]:value}:x));};return <fieldset key={i} style={{border:0,padding:"12px 0",minWidth:0}}><legend>Stavka {i+1}</legend>
  <label>Naziv rada<input required minLength={2} maxLength={120} value={l.name} onChange={e=>change("name",e.target.value)}/></label>
  <label>Točan opseg rada (iz dokumenta)<textarea required minLength={2} maxLength={300} value={l.scope} onChange={e=>change("scope",e.target.value)}/></label>
  <div className="grid2"><label>Količina<input required type="number" min=".001" step=".001" value={l.quantity} onChange={e=>change("quantity",e.target.value)}/></label><label>Jedinica<input required maxLength={12} value={l.unit} onChange={e=>change("unit",e.target.value)}/></label></div>
  <label>Materijal<select aria-label="Materijal" value={l.material} onChange={e=>change("material",e.target.value)}><option value="unknown">Nije jasno</option><option value="included">Uključen</option><option value="excluded">Nije uključen</option></select></label><label>Ukupna cijena stavke (€)<input required type="number" min="0" step=".01" value={l.amount} onChange={e=>change("amount",e.target.value)}/></label>
  <label>PDV<select aria-label="PDV" value={l.vat_mode} onChange={e=>change("vat_mode",e.target.value)}><option value="unknown">Nije jasno</option><option value="gross">Iznos s PDV-om</option><option value="net">Iznos bez PDV-a</option></select></label>
  {l.vat_mode==="net"&&<label>Stopa PDV-a navedena na ponudi<select aria-label="Stopa PDV-a navedena na ponudi" required value={l.vat_rate} onChange={e=>change("vat_rate",e.target.value)}><option value="">Odaberi</option>{["0","5","13","25"].map(v=><option key={v}>{v}</option>)}</select></label>}
  {lines.length>1&&<button type="button" className="light" onClick={()=>{clear();setScopeConfirmed(false);setConfirmed(false);setLines(lines.filter((_,j)=>j!==i));}}>Ukloni stavku</button>}</fieldset>})}
  <button type="button" className="light" disabled={lines.length>=20} onClick={()=>{clear();setScopeConfirmed(false);setConfirmed(false);setLines([...lines,empty()]);}}>Dodaj stavku</button></fieldset>}
 return <section aria-label="Usporedba vanjskih ponuda" className="panel" style={{marginTop:16}}><p className="eyebrow">CLIENT PREMIUM</p><h3>Usporedi dvije vanjske ponude</h3>
 {!ready?<p>Provjeravamo paket…</p>:!active?<p>Napredna usporedba zahtijeva aktivan Premium. <Link href="/pretplata?audience=client">Pogledaj pakete</Link></p>:rows.length<2?<p>Najprije spremi dvije ponude za ovaj projekt.</p>:<form className="form" onSubmit={compare}><p>Ručno prepiši stavke iz dvije spremljene ponude. RENOVA ne čita dokument automatski i ne izmišlja stavke. Nalaz s ručnim unosom spremit će se u ovaj projekt.</p>
 <div className="grid2">{fields("A",a,setA,la,setLa,b)}{fields("B",b,setB,lb,setLb,a)}</div><label style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);clear();}}/> Potvrđujem da su oba spremljena ukupna iznosa konačni iznosi s PDV-om.</label>
 <label style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" disabled={busy} checked={scopeConfirmed} onChange={e=>{setScopeConfirmed(e.target.checked);clear();}}/> Potvrđujem da sam s izvođačima provjerio isti cjelovit opseg, materijal, rokove i uvjete.</label>
 <button disabled={busy||!a||!b||a===b}>{busy?"Provjeravamo…":"Usporedi vanjske ponude i spremi nalaz"}</button>{error&&<p role="alert">{error}</p>}
 {result&&<><p>A: {result.gross_a===null?"PDV nejasan":eur(result.gross_a)} · B: {result.gross_b===null?"PDV nejasan":eur(result.gross_b)}</p><Findings e={result}/><small>Nalaz je spremljen. Ovo je provjera ručnog unosa, ne stručna analiza dokumenta.</small></>}
 </form>}</section>;
}
