"use client";
import {useEffect,useState} from "react";
import Findings,{type ComparisonFindings} from "./comparison-findings";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
import {resolveEntitlement} from "@/lib/plan-catalog-data";
type Quote = {id:string;total_eur:number;company_name?:string};
type QuoteResult = {id:string;total:number;description:string|null;items:{name:string;quantity:number;unit:string;total:number;vat:number;includes_vat:boolean}[]};
const money=(n:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(n);
export default function PremiumCompare({projectId,userId,quotes}:{projectId:string;userId:string;quotes:Quote[]}){
 const [active,setActive]=useState(false),[ready,setReady]=useState(false),[a,setA]=useState(""),[b,setB]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<QuoteResult[]|null>(null),[scopeConfirmed,setScopeConfirmed]=useState(false),[findings,setFindings]=useState<ComparisonFindings|null>(null);
 useEffect(()=>{let current=true;void createClient().from("client_subscriptions").select("plan,status,current_period_end").eq("client_id",userId).maybeSingle().then(({data,error})=>{if(current){setActive(!error&&resolveEntitlement("client",data)==="active");setReady(true);}});return()=>{current=false;};},[userId]);
 async function compare(){setBusy(true);setError("");setResult(null);setFindings(null);try{const {data,error}=await createClient().rpc("save_internal_quote_comparison",{p_project:projectId,p_a:a,p_b:b,p_scope_confirmed:scopeConfirmed});if(error||!data||!Array.isArray(data.quotes)||data.quotes.length!==2)throw new Error("Provjera paketa ili ponuda nije uspjela.");setResult(data.quotes as QuoteResult[]);setFindings(data);window.dispatchEvent(new Event("renova-comparison-saved"));}catch(e){setError(e instanceof Error?e.message:"Usporedba nije dostupna.");}finally{setBusy(false);}}
 return <section aria-label="Usporedba RENOVA ponuda" className="panel" style={{marginBottom:16}}>
  <p className="eyebrow">CLIENT PREMIUM</p><h3>Strukturirana usporedba dviju ponuda</h3>
  {!ready?<p role="status">Provjeravamo dostupnost paketa…</p>:!active?<><p>Usporedi opseg radova, materijale, PDV i nejasne stavke dviju ponuda. Ta je funkcija dostupna samo uz aktivan Premium; kupnja još nije dostupna. Sve pojedinačne ponude ostaju dostupne.</p><Link className="btn light" href="/pretplata?audience=client#primjer-usporedbe">Pogledaj izmišljeni primjer</Link></>:quotes.length<2?<p>Za usporedbu su potrebne dvije ponude istog projekta.</p>:<>
   <div className="grid2">{[["A",a,setA],["B",b,setB]].map(([label,value,setter])=><label key={String(label)}>Ponuda {String(label)}<select aria-label={"Ponuda "+String(label)} value={String(value)} onChange={e=>{(setter as (v:string)=>void)(e.target.value);setResult(null);setFindings(null);setScopeConfirmed(false);}} disabled={busy}><option value="">Odaberi ponudu</option>{quotes.filter(q=>q.id!==(label==="A"?b:a)).map(q=><option key={q.id} value={q.id}>{q.company_name||"Izvođač"} · {money(q.total_eur)}</option>)}</select></label>)}</div>
   <label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" disabled={busy} checked={scopeConfirmed} onChange={e=>{setScopeConfirmed(e.target.checked);setFindings(null);setResult(null);}}/> Potvrđujem da sam s izvođačima provjerio isti opseg, materijal, rokove i uvjete.</label>
   <button type="button" disabled={!a||!b||a===b||busy} onClick={compare}>{busy?"Provjeravamo…":"Usporedi RENOVA ponude i spremi nalaz"}</button>{error&&<p role="alert">{error}</p>}
   {result&&<>{findings&&<Findings e={findings}/>}<div className="grid2">{result.map((q,index)=><article key={q.id}><h4>Ponuda {"AB"[index]} · {money(q.total)}</h4><p>{q.description||"Opis nije naveden."}</p>{q.items.length===0?<p>Opseg nije razrađen; provjeri s izvođačem.</p>:<ul>{q.items.map((i,n)=><li key={n}>{i.name} · {i.quantity} {i.unit} · {money(i.total)} · PDV {i.vat}% ({i.includes_vat?"uključen u jediničnu cijenu":"nije uključen u jediničnu cijenu"})</li>)}</ul>}</article>)}</div></>}
  </>}
 </section>;
}
