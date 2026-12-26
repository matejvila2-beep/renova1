"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {timingPresets} from "@/lib/calculator-planning";
import {parseProjectBudget} from "@/lib/project-form-numbers";
import {planClient} from "../browser";
import PlanForm from "../plan-form";
import CalculatorTransferReview from "@/app/components/calculator-transfer-review";
import {clearCalculatorTransfer,currentTransferPath,privateTransferRows,readCalculatorTransfer,requestedTransfer,type CalculatorTransfer} from "@/lib/calculator-project-handoff";
import {durationEstimate,entryFields,entryKinds,entriesTable,formatInput,formatMoney,names,planDraft,planFields,plansTable,uuidPattern,type Entry,type EntryKind,type Plan,type Stats} from "../model";
import styles from "../diy.module.css";

const size=25;
const empty=()=>({title:"",body:"",amount:"",expenseState:"booked" as "booked"|"paid"});
const initialDrafts=()=>({task:empty(),note:empty(),issue:empty(),expense:empty()});
const single={task:"zadatak",note:"bilješku",issue:"poteškoću",expense:"trošak"} as const;
type Session=Extract<Awaited<ReturnType<typeof planClient>>,{kind:"ready"}>;

export default function MyPlan(){
 const route=useParams<{id:string}>();
 const id=typeof route.id==="string"?route.id:"";
 const [state,setState]=useState<"loading"|"ready"|"denied"|"missing"|"error">("loading");
 const [session,setSession]=useState<Session|null>(null);
 const [transfer,setTransfer]=useState<CalculatorTransfer|null>(null);
 const [transferStatus,setTransferStatus]=useState("");
 const [plan,setPlan]=useState<Plan|null>(null);
 const [stats,setStats]=useState<Stats|null>(null);
 const [kind,setKind]=useState<EntryKind>("task");
 const [index,setIndex]=useState(0),[total,setTotal]=useState(0),[refresh,setRefresh]=useState(0);
 const [entries,setEntries]=useState<Entry[]|null>(null);
 const [drafts,setDrafts]=useState(initialDrafts);
 const [editId,setEditId]=useState<string|null>(null),[confirmId,setConfirmId]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[status,setStatus]=useState("");
 const lock=useRef(false);
 const titleRef=useRef<HTMLInputElement>(null);
 const draft=drafts[kind];
 const priorDraft=useRef<typeof draft|null>(null);

 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  if(!uuidPattern.test(id)){setState("missing");return;}
  async function load(){
   try{
    const signed=await planClient(currentTransferPath("/moji-planovi/"+id));
    if(!active||signed.kind==="redirect")return;
    if(signed.kind==="denied"){setState("denied");return;}
    const p=await signed.db.from(plansTable).select(planFields).eq("id",id).eq("owner_id",signed.userId).abortSignal(controller.signal).maybeSingle();
    if(!active)return;
    if(p.error)throw Error();
    if(!p.data){setState("missing");return;}
    const [sum,list]=await Promise.all([
     signed.db.rpc("diy_plan_totals",{wanted_plan:id}).abortSignal(controller.signal).maybeSingle(),
     signed.db.from(entriesTable).select(entryFields,{count:"exact"}).eq("plan_id",id).eq("owner_id",signed.userId).eq("kind",kind).order("created_at",{ascending:false}).order("id",{ascending:false}).range(index*size,index*size+size-1).abortSignal(controller.signal),
    ]);
    if(!active)return;
    if(sum.error||!sum.data||list.error||list.count===null)throw Error();
    if(index>0&&index*size>=list.count){setIndex(Math.max(0,Math.ceil(list.count/size)-1));return;}
    setPlan(p.data as Plan);setStats(sum.data as Stats);setTotal(list.count);setEntries((list.data||[]) as Entry[]);setSession(signed);setState("ready");
   }catch{if(active)setState("error");}
  }
  void load();return()=>{active=false;controller.abort();};
 },[id,kind,index,refresh]);
 useEffect(()=>{
  if(!session)return;
  const {data:{subscription}}=session.db.auth.onAuthStateChange((event,current)=>{
   if(event==="SIGNED_OUT"||(current?.user.id&&current.user.id!==session.userId))window.location.replace("/moji-planovi");
  });
  return()=>subscription.unsubscribe();
 },[session]);

 function changeKind(next:EntryKind){
  if(next===kind||busy||editId)return;
  setEntries(null);setKind(next);setIndex(0);setConfirmId(null);setError("");setStatus("");
 }
 const setDraft=(next:Partial<typeof draft>)=>setDrafts(current=>({...current,[kind]:{...current[kind],...next}}));
 function clearForm(){const restore=editId&&priorDraft.current?priorDraft.current:empty();priorDraft.current=null;setDrafts(current=>({...current,[kind]:restore}));setEditId(null);}
 async function mutate(work:()=>Promise<void>,failure:string){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");setStatus("");
  try{await work();}catch{setError(failure);}finally{lock.current=false;setBusy(false);}
 }
 function saveEntry(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!session||!draft.title.trim())return;
  const amount=parseProjectBudget(draft.amount);
  if(kind==="expense"&&(amount.kind!=="amount"||amount.amount<=0)){setError("Unesi iznos veći od nule. Koristi zarez ili točku, bez razdvajanja tisućica.");return;}
  void mutate(async()=>{
   const base={title:draft.title.trim(),body:draft.body.trim(),expense_eur:kind==="expense"&&amount.kind==="amount"?amount.amount:null,expense_state:kind==="expense"?draft.expenseState:null};
   const saved=editId
      ? await session.db.from(entriesTable).update(base).eq("id",editId).eq("plan_id",id).eq("owner_id",session.userId).select("id").single()
      : await session.db.from(entriesTable).insert({...base,plan_id:id,kind}).select("id").single();
   if(saved.error||!saved.data)throw Error();
   if(!editId)setIndex(0);
   setStatus(editId?"Izmjene su spremljene.":"Stavka je spremljena u privatni projekt.");clearForm();setRefresh(x=>x+1);
  },"Spremanje nije uspjelo. Tvoj je unos ostao u obrascu.");
 }
 function setDone(entry:Entry){
  if(!session)return;
  void mutate(async()=>{
   const changed=await session.db.from(entriesTable).update({is_done:!entry.is_done}).eq("id",entry.id).eq("plan_id",id).eq("owner_id",session.userId).select("id").single();
   if(changed.error||!changed.data)throw Error();
   setStatus(entry.is_done?"Ponovno otvoreno.":"Označeno kao gotovo.");setRefresh(x=>x+1);
  },"Status nije promijenjen. Pokušaj ponovno.");
 }
 function removeEntry(entry:Entry){
  if(!session)return;
  void mutate(async()=>{
   const result=await session.db.from(entriesTable).delete().eq("id",entry.id).eq("plan_id",id).eq("owner_id",session.userId).select("id").single();
   if(result.error||!result.data)throw Error();
   if(editId===entry.id)clearForm();
   setConfirmId(null);setStatus("Stavka je uklonjena.");setRefresh(x=>x+1);
  },"Stavka nije uklonjena. Pokušaj ponovno.");
 }

 const ready=state==="ready"&&plan?.id===id.toLowerCase()&&!!stats;
 useEffect(()=>{
  if(!ready)return;
  const pending=readCalculatorTransfer("private");
  setTransfer(pending);
  if(!pending&&requestedTransfer(location.search))setTransferStatus("Popis više nije dostupan u ovoj kartici.");
 },[id,ready]);
 function addCalculatorTasks(){
  if(!session||!ready||!transfer||editId||busy||lock.current)return;
  const fresh=readCalculatorTransfer("private");
  if(!fresh||fresh.id!==transfer.id){setTransfer(null);setTransferStatus("Popis više nije dostupan u ovoj kartici.");return;}
  setTransferStatus("");
  void mutate(async()=>{
   const saved=await session.db.from(entriesTable).insert(privateTransferRows(id,fresh.draft));
   if(saved.error)throw Error();
   clearCalculatorTransfer("private",fresh.id);setTransfer(null);
   window.history.replaceState(window.history.state,"","/moji-planovi/"+encodeURIComponent(id));
   setTransferStatus("Dodano u privatni projekt: "+fresh.draft.lines.length+" stavki. Izvođačima nije ništa poslano.");
   setKind("task");setIndex(0);setRefresh(n=>n+1);
  },"Zadaci iz kalkulatora nisu spremljeni. Popis nije promijenjen. Pokušaj ponovno.");
 }
 const suggested=plan?durationEstimate(plan):null;
 const paid=Number(stats?.paid_eur??0),booked=Number(stats?.booked_eur??0);
 const selectedScope=plan?.timing_scope?timingPresets[plan.timing_scope]:null;
 const remaining=plan?.budget_eur===null||plan?.budget_eur===undefined?null:Math.round(Number(plan.budget_eur)*100-paid*100-booked*100)/100;
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/moji-planovi">← Moji privatni projekti</Link></nav>
  <header className="pagehead">
   <div className="eyebrow">SAMO ZA TEBE</div><h1 id="glavni-sadrzaj" tabIndex={-1}>{ready&&plan?plan.title:"Privatni projekt"}</h1>
   {ready&&<p className="muted">Ovaj projekt vidiš samo ti. Ne pojavljuje se u javnim projektima i ne šalje se izvođačima.</p>}
  </header>
  {state==="loading"&&<p role="status">Učitavamo privatni projekt…</p>}
  {state==="denied"&&<p role="alert">Privatni projekti dostupni su klijentskim računima.</p>}
  {state==="missing"&&<p role="alert">Privatni projekt nije dostupan.</p>}
  {state==="error"&&<div className="panel"><p role="alert">Privatni projekt trenutačno nije moguće učitati.</p><button className="light" onClick={()=>{setState("loading");setRefresh(x=>x+1);}}>Pokušaj ponovno</button></div>}
  {ready&&plan&&stats&&<>
   {transfer&&<CalculatorTransferReview transfer={transfer} title="Dodaj radove u ovaj privatni projekt" description={"Odredište: "+plan.title+". Zadatke možeš uređivati nakon spremanja. Bez cijena i bez upita izvođačima."}>
    <button type="button" disabled={busy||!!editId} onClick={addCalculatorTasks}>Dodaj kao privatne zadatke</button>
    <Link className="btn light" href={currentTransferPath("/moji-planovi")}>Odaberi drugi projekt</Link>
    {editId&&<p className="muted">Najprije dovrši uređivanje trenutne stavke.</p>}
   </CalculatorTransferReview>}
   {transferStatus&&<p role="status" className="notice">{transferStatus}</p>}
   <section className={"panel "+styles.standout} aria-labelledby="diy-summary">
    <h2 id="diy-summary">Plan, rok i budžet</h2>
    <div className={styles.grid}>
     <div className={styles.stat}>Dovršeni zadaci<strong>{stats.tasks_done} / {stats.tasks_total}</strong></div>
     <div className={styles.stat}>Otvorene poteškoće<strong>{stats.open_issues}</strong></div>
     <div className={styles.stat}>Moje željeno trajanje<strong>{plan.target_days===null?"Nije uneseno":plan.target_days+" dana"}</strong></div>
     <div className={styles.stat}>Okvirno trajanje iz kalkulatora<strong>{suggested?suggested.join("–")+" dana":"Nema pouzdanog raspona"}</strong></div>
     <div className={styles.stat}>Moj budžet<strong>{plan.budget_eur===null?"Nije unesen":formatMoney(Number(plan.budget_eur))}</strong></div>
     <div className={styles.stat}>Moja procjena cijene<strong>{plan.estimate_min_eur===null||plan.estimate_max_eur===null?"Nije unesena":formatMoney(Number(plan.estimate_min_eur))+" – "+formatMoney(Number(plan.estimate_max_eur))}</strong></div>
     <div className={styles.stat}>Plaćeno<strong>{formatMoney(paid)}</strong></div>
     <div className={styles.stat}>Dogovoreno, neplaćeno<strong>{formatMoney(booked)}</strong></div>
     <div className={styles.stat}>{remaining!==null&&remaining<0?"Iznad budžeta":"Preostaje nakon obveza"}<strong>{remaining===null?"Nema budžeta":formatMoney(Math.abs(remaining))}</strong></div>
    </div>
    <p className="muted">{suggested&&selectedScope?selectedScope.scope+" Raspon pretpostavlja započete radove, spremne materijale i objavljene uvjete rada. Tvoj tempo može bitno odstupati.":"Za privatan plan nema procjene trajanja bez odgovarajućeg potvrđenog scenarija."} <Link href="/kalkulator#calc-duration-panel">Detalji i izvori u kalkulatoru ↗</Link></p>
    <details className={"panel "+styles.details}>
     <summary>Uredi naziv, budžet i trajanje</summary>
     <PlanForm initial={planDraft(plan)} action="Spremi postavke projekta" onSave={async values=>{
      if(!session)throw Error();
      const saved=await session.db.from(plansTable).update(values).eq("id",id).eq("owner_id",session.userId).select(planFields).single();
      if(saved.error||!saved.data)throw Error();
      setPlan(saved.data as Plan);setStatus("Postavke su spremljene.");
     }}/>
    </details>
   </section>
   <section className="section" aria-labelledby="diy-entries">
    <h2 id="diy-entries">Radni prostor</h2>
    <div className={styles.tabs} role="group" aria-label="Vrsta zapisa">{entryKinds.map(value=><button type="button" className={kind===value?"btn":"light"} aria-pressed={kind===value} disabled={busy||Boolean(editId)} onClick={()=>changeKind(value)} key={value}>{names[value]}</button>)}</div>
    <div className="panel">
     <h3 id="diy-entry-title">{(editId?"Uredi ":"Dodaj ")+single[kind]}</h3>
     <form className="form" onSubmit={saveEntry} aria-labelledby="diy-entry-title">
      <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
       <div className="field"><label htmlFor="diy-entry-name">Naziv stavke</label><input ref={titleRef} id="diy-entry-name" required maxLength={120} value={draft.title} onChange={event=>setDraft({title:event.target.value})}/></div>
       {kind==="expense"&&<div className="grid2"><div className="field"><label htmlFor="diy-entry-amount">Iznos (€)</label><input id="diy-entry-amount" required inputMode="decimal" maxLength={12} value={draft.amount} onChange={event=>setDraft({amount:event.target.value})}/></div><div className="field"><label htmlFor="diy-entry-cost-state">Stanje troška</label><select id="diy-entry-cost-state" value={draft.expenseState} onChange={event=>setDraft({expenseState:event.target.value==="paid"?"paid":"booked"})}><option value="booked">Dogovoreno, neplaćeno</option><option value="paid">Plaćeno</option></select></div></div>}
       <div className="field"><label htmlFor="diy-entry-body">Detalji (neobavezno)</label><textarea id="diy-entry-body" rows={2} maxLength={2000} value={draft.body} onChange={event=>setDraft({body:event.target.value})}/></div>
       <div className={styles.actions}><button type="submit">{busy?"Spremam…":editId?"Spremi izmjene":"Spremi stavku"}</button>{editId&&<button type="button" className="light" onClick={clearForm}>Odustani od uređivanja</button>}</div>
      </fieldset>
     </form>
     {error&&<p className="notice error" role="alert">{error}</p>}
     {status&&<p className="notice" role="status">{status}</p>}
    </div>
    {entries===null?<p role="status">Učitavamo stavke…</p>:entries.length===0?<p className="muted">Još nema spremljenih stavki ove vrste.</p>:<ul className={styles.entries}>
      {entries.map(entry=><li className="item" key={entry.id}>
       <div className={styles.entryText}>
        {(entry.kind==="task"||entry.kind==="issue")?<label className={styles.inline}><input type="checkbox" checked={entry.is_done} disabled={busy} onChange={()=>setDone(entry)}/><strong style={{textDecoration:entry.is_done?"line-through":undefined}}>{entry.title}</strong></label>:<strong>{entry.title}</strong>}
        {entry.body&&<p>{entry.body}</p>}
        {entry.kind==="expense"&&entry.expense_eur!==null&&<p>{formatMoney(Number(entry.expense_eur))} · {entry.expense_state==="paid"?"Plaćeno":"Dogovoreno, neplaćeno"}</p>}
       </div>
       <div className={styles.actions}>
        <button type="button" className="light" disabled={busy||!!editId} onClick={()=>{priorDraft.current=draft;setEditId(entry.id);setDraft({title:entry.title,body:entry.body,amount:formatInput(entry.expense_eur),expenseState:entry.expense_state||"booked"});requestAnimationFrame(()=>titleRef.current?.focus());}}>Uredi</button>
        {confirmId===entry.id?<><button type="button" disabled={busy} onClick={()=>removeEntry(entry)}>Potvrdi uklanjanje</button><button type="button" className="light" disabled={busy} onClick={()=>setConfirmId(null)}>Zadrži</button></>:<button type="button" className="light" disabled={busy} onClick={()=>setConfirmId(entry.id)}>Ukloni</button>}
       </div>
      </li>)}
     </ul>}
     {total>size&&<div className={styles.actions}><button type="button" className="light" disabled={busy||index===0} onClick={()=>{setEntries(null);setConfirmId(null);setIndex(x=>x-1);}}>Prethodna stranica</button><span>Stranica {index+1} od {Math.ceil(total/size)}</span><button type="button" className="light" disabled={busy||(index+1)*size>=total} onClick={()=>{setEntries(null);setConfirmId(null);setIndex(x=>x+1);}}>Sljedeća stranica</button></div>}
   </section>
  </>}
 </div></main>;
}
