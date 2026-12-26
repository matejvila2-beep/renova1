"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {parsePlannerHandoff,plannerHandoffKey,plannerHandoffHref,plannerNote,type PlannerHandoff} from "@/lib/calculator-planner-handoff";
import {createClient} from "@/lib/supabase/client";

type Item={id:string;item_type:"note"|"task";title:string;body:string;due_at:string|null;is_done:boolean};
const fields="id,item_type,title,body,due_at,is_done";
const blank={item_type:"task" as "note"|"task",title:"",body:"",due_at:""};
function localDay(){const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");}
function dateLabel(date:string){return new Date(date+"T12:00:00").toLocaleDateString("hr-HR");}

export default function PrivatniPlaner(){
 const [items,setItems]=useState<Item[]>([]);
 const [completed,setCompleted]=useState(false);
 const [historyPage,setHistoryPage]=useState(0);
 const [historyCount,setHistoryCount]=useState(0);
 useEffect(()=>{
  const sync=()=>{setCompleted(location.hash==="#dovrseno");setHistoryPage(0);};
  sync();window.addEventListener("hashchange",sync);
  return()=>window.removeEventListener("hashchange",sync);
 },[]);
 function showView(next:boolean){
  if(next===completed)return;
  focusResults.current=true;setState("loading");setCompleted(next);setConfirmId(null);setHistoryPage(0);
  const target=new URL(location.href);
  target.hash=next?"dovrseno":"";
  window.history.replaceState(window.history.state,"",target);
 }
 const [draft,setDraft]=useState(blank);
 const entryForm=useRef<HTMLDetailsElement>(null);
 function showEntryForm(){
  if(entryForm.current)entryForm.current.open=true;
  requestAnimationFrame(()=>document.getElementById("planner-title")?.focus());
 }
 const [editId,setEditId]=useState<string|null>(null);
 const [confirmId,setConfirmId]=useState<string|null>(null);
 const [state,setState]=useState<"loading"|"ready"|"denied"|"error">("loading");
 const [retry,setRetry]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [status,setStatus]=useState("");
 const [handoff,setHandoff]=useState<PlannerHandoff|null>(null);
 const [handoffMissing,setHandoffMissing]=useState(false);
 const [imported,setImported]=useState(false);
 const draftInUse=!!(editId||draft.title||draft.body||draft.due_at);
 function finishHandoff(){
  try{sessionStorage.removeItem(plannerHandoffKey);}catch{/* Browser storage can be disabled. */}
  const url=new URL(location.href);
  url.searchParams.delete("iz");
  window.history.replaceState(window.history.state,"",url);
  setHandoff(null);setHandoffMissing(false);setImported(false);
 }
 function prepareNote(){
  if(!handoff||draftInUse||busy)return;
  const fresh=parsePlannerHandoff(JSON.stringify(handoff));
  if(!fresh){setHandoff(null);setHandoffMissing(true);return;}
  setDraft({item_type:"note",due_at:"",...plannerNote(fresh)});
  setImported(true);setError("");setStatus("Popis je u obrascu. Pregledaj ga i spremi kad budeš spreman/na.");
  showEntryForm();
 }
 const focusResults=useRef(false);
 useEffect(()=>{
  if(state==="ready"&&focusResults.current){focusResults.current=false;document.getElementById("planner-list-title")?.focus();}
 },[state]);
 function goToHistoryPage(index:number){focusResults.current=true;setState("loading");setHistoryPage(index);}
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  setState("loading");
  async function load(){
   try{
    const db=createClient();
    const {data:{user},error:authError}=await db.auth.getUser();
    if(!active)return;
    const wantsHandoff=new URLSearchParams(location.search).get("iz")==="kalkulator";
    if(!user){if(authError&&authError.name!=="AuthSessionMissingError")throw authError;window.location.replace("/prijava?role=client&next="+encodeURIComponent(wantsHandoff?plannerHandoffHref:"/privatni-planer"));return;}
    const {data:role,error:roleError}=await db.from("profiles").select("role").eq("id",user.id).abortSignal(controller.signal).single();
    if(!active)return;
    if(roleError)throw roleError;
    if(role.role!=="client"){setState("denied");return;}
    const query=db.from("user_workspace_items").select(fields,completed?{count:"exact"}:undefined).eq("user_id",user.id)
     .order("created_at",{ascending:false}).order("id",{ascending:false});
    const {data,error,count}=await (completed
     ? query.eq("item_type","task").eq("is_done",true).range(historyPage*20,historyPage*20+19)
     : query.limit(150)).abortSignal(controller.signal);
    if(!active)return;
    if(error)throw error;
    if(completed&&count===null)throw Error();
    const last=Math.max(0,Math.ceil((count??0)/20)-1);
    if(completed&&historyPage>last){setHistoryPage(last);return;}
    if(wantsHandoff){
     let pending:PlannerHandoff|null=null;
     try{pending=parsePlannerHandoff(sessionStorage.getItem(plannerHandoffKey));}catch{/* No access to storage. */}
     setHandoff(pending);setHandoffMissing(!pending);
    }
    setHistoryCount(count??0);setItems((data||[]) as Item[]);setState("ready");
   }catch{if(active)setState("error");}
  }
  void load();return()=>{active=false;controller.abort();};
 },[retry,completed,historyPage]);
 async function save(event:React.FormEvent){
  event.preventDefault();
  if(busy||state!=="ready")return;
  setError("");setStatus("");
  if(!draft.title.trim()){setError("Unesi naslov.");return;}
  setBusy(true);
  try{
   const db=createClient();
   const payload={title:draft.title.trim(),body:draft.body,due_at:draft.item_type==="task"&&draft.due_at?draft.due_at:null};
   const result=editId
    ? await db.from("user_workspace_items").update(payload).eq("id",editId).select(fields).single()
    : await db.from("user_workspace_items").insert({...payload,item_type:draft.item_type}).select(fields).single();
   if(result.error||!result.data)throw Error();
   const item=result.data as Item;
   setItems(current=>editId?current.map(row=>row.id===editId?item:row):completed?current:[item,...current].slice(0,150));
   if(imported&&!editId)finishHandoff();
   setDraft(blank);setEditId(null);setStatus(editId?"Promjene su spremljene.":"Stavka je spremljena.");
  }catch{setError("Spremanje nije uspjelo. Unos je zadržan; pokušaj ponovno.");}
  finally{setBusy(false);}
 }
 async function toggle(item:Item){
  if(busy||state!=="ready")return;
  setBusy(true);setError("");setStatus("");
  try{
   const {data,error}=await createClient().from("user_workspace_items").update({is_done:!item.is_done}).eq("id",item.id).select(fields).single();
   if(error||!data)throw Error();
   if(completed){focusResults.current=true;setState("loading");setItems(current=>current.filter(row=>row.id!==item.id));setRetry(value=>value+1);}else setItems(current=>current.map(row=>row.id===item.id?data as Item:row));setStatus(item.is_done?"Zadatak je ponovno otvoren.":"Zadatak je dovršen.");
  }catch{setError("Status zadatka nije promijenjen.");}finally{setBusy(false);}
 }
 async function remove(item:Item){
  if(busy||state!=="ready")return;
  setBusy(true);setError("");setStatus("");
  try{
   const {data,error}=await createClient().from("user_workspace_items").delete().eq("id",item.id).select("id").single();
   if(error||!data)throw Error();
   setItems(current=>current.filter(row=>row.id!==item.id));
   if(editId===item.id){setEditId(null);setDraft(blank);}
   if(completed){focusResults.current=true;setState("loading");setRetry(value=>value+1);}
   setConfirmId(null);setStatus("Stavka je obrisana.");
  }catch{setError("Stavka nije obrisana.");}finally{setBusy(false);}
 }
 const today=localDay();
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/dashboard">← Moje renovacije</Link></nav>
  <header className="pagehead"><div className="eyebrow">Moj privatni prostor</div><h1>Bilješke i zadaci</h1><p className="muted">Ovo vidiš samo ti. Datumi služe za pregled rokova u planeru. Ne šaljemo e-mail, SMS ni druge obavijesti.</p></header>
  {state==="loading"?<p role="status">Učitavamo planer…</p>:state==="denied"?<p role="alert">Planer je dostupan klijentima.</p>:state==="error"?<div className="panel"><p role="alert">Planer trenutačno nije dostupan.</p><button type="button" className="light" onClick={()=>setRetry(value=>value+1)}>Pokušaj ponovno</button></div>:<>
   {error&&<p className="notice error" role="alert">{error}</p>}
   {status&&<p className="notice" role="status">{status}</p>}
   {!completed&&handoffMissing&&<p className="notice" role="status">U ovoj kartici nema popisa za prijenos ili je popis istekao. <Link href="/kalkulator">Otvori kalkulator</Link></p>}
   {!completed&&handoff&&!imported&&<section className="panel" style={{marginBottom:16}} aria-labelledby="planner-import-title">
    <h2 id="planner-import-title">Popis iz kalkulatora</h2>
    <p className="muted">{handoff.lines.length} stavki iz procjene. Prenose se samo radovi i količine. Ništa se ne sprema dok ne potvrdiš.</p>
    {draftInUse&&<p>Završi trenutni unos prije dodavanja popisa.</p>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
     <button type="button" disabled={draftInUse||busy} onClick={prepareNote}>Pripremi privatnu bilješku</button>
     <button type="button" className="light" disabled={busy} onClick={finishHandoff}>Zanemari prijenos</button>
    </div>
   </section>}
   <details ref={entryForm} className="panel" aria-labelledby="planner-form-title" style={{padding:"0 15px 0"}}>
    <summary id="planner-form-title" style={{cursor:"pointer",minHeight:44,padding:"12px 0",fontWeight:750}}>{editId?"Uredi stavku":"Dodaj stavku"}{draftInUse&&!editId&&<span className="muted" style={{fontWeight:500}}> · nespremljeni unos</span>}</summary>
    <form className="form" onSubmit={save} style={{paddingBottom:15}}>
     {!editId&&<div className="field"><label htmlFor="planner-type">Vrsta</label><select id="planner-type" value={draft.item_type} onChange={e=>setDraft(current=>({...current,item_type:e.target.value==="note"?"note":"task",due_at:""}))}><option value="task">Zadatak</option><option value="note">Bilješka</option></select></div>}
     <div className="field"><label htmlFor="planner-title">Naslov</label><input id="planner-title" required maxLength={160} value={draft.title} onChange={e=>setDraft(current=>({...current,title:e.target.value}))}/></div>
     <div className="field"><label htmlFor="planner-body">Detalji (neobavezno)</label><textarea id="planner-body" maxLength={5000} value={draft.body} onChange={e=>setDraft(current=>({...current,body:e.target.value}))}/></div>
     {draft.item_type==="task"&&<div className="field"><label htmlFor="planner-due">Rok (neobavezno)</label><input id="planner-due" type="date" value={draft.due_at} onChange={e=>setDraft(current=>({...current,due_at:e.target.value}))}/></div>}
     <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="submit" disabled={busy}>{editId?"Spremi promjene":"Spremi stavku"}</button>{editId&&<button type="button" className="light" disabled={busy} onClick={()=>{setEditId(null);setDraft(blank);}}>Odustani od uređivanja</button>}</div>
    </form>
   </details>
   <section className="section" aria-labelledby="planner-list-title"><h2 id="planner-list-title" tabIndex={-1}>Moje stavke</h2>
    <div role="group" aria-label="Prikaz stavki" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
     <button type="button" className={completed?"light":undefined} aria-pressed={!completed} disabled={busy} onClick={()=>showView(false)}>Sve stavke</button>
     <button id="dovrseno" type="button" className={completed?undefined:"light"} aria-pressed={completed} disabled={busy} onClick={()=>showView(true)}>Dovršeno</button>
    </div>
    {completed&&<p className="muted">Zadaci koje si osobno označio/la dovršenima, ne potvrda izvedenih radova.</p>}
    {items.length===0?<p className="muted">{completed?"Još nema zadataka koje si označio/la dovršenima.":"Još nema spremljenih bilješki ni zadataka."}</p>:<ul className="list" style={{listStyle:"none",padding:0}}>
    {items.map(item=><li className="item" key={item.id}>
     <div style={{minWidth:0,overflowWrap:"anywhere"}}><span className="eyebrow">{item.item_type==="task"?"Zadatak":"Bilješka"}</span><h3 style={{textDecoration:item.is_done?"line-through":undefined}}>{item.title}</h3>
      {item.body&&(item.body.length>160||item.body.split("\n").length>3?<details style={{margin:"4px 0"}}><summary style={{cursor:"pointer",minHeight:44,padding:"11px 0",fontWeight:650}}>Detalji</summary><p style={{whiteSpace:"pre-wrap",margin:"5px 0"}}>{item.body}</p></details>:<p style={{whiteSpace:"pre-wrap",margin:"5px 0"}}>{item.body}</p>)}
      {item.due_at&&<p className="muted">Rok: {dateLabel(item.due_at)}{!item.is_done&&item.due_at<today?" · Rok je prošao":!item.is_done&&item.due_at===today?" · Danas":""}</p>}
     </div>
     <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{item.item_type==="task"&&<button type="button" className="light" disabled={busy} onClick={()=>void toggle(item)}>{item.is_done?"Ponovno otvori":"Označi dovršeno"}</button>}<button type="button" className="light" disabled={busy} onClick={()=>{setImported(false);setEditId(item.id);setDraft({item_type:item.item_type,title:item.title,body:item.body,due_at:item.due_at||""});showEntryForm();}}>Uredi</button>
     {confirmId===item.id?<><button type="button" disabled={busy} onClick={()=>void remove(item)}>Potvrdi brisanje</button><button type="button" className="light" disabled={busy} onClick={()=>setConfirmId(null)}>Zadrži</button></>:<button type="button" className="light" disabled={busy} onClick={()=>setConfirmId(item.id)}>Obriši</button>}</div>
    </li>)}
   </ul>}
   {completed&&historyCount>20&&<div role="group" aria-label="Stranice dovršenih zadataka" style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
    <button type="button" className="light" disabled={busy||historyPage===0} onClick={()=>goToHistoryPage(historyPage-1)}>Prethodna</button>
    <span>Stranica {historyPage+1} od {Math.ceil(historyCount/20)}</span>
    <button type="button" className="light" disabled={busy||(historyPage+1)*20>=historyCount} onClick={()=>goToHistoryPage(historyPage+1)}>Sljedeća</button>
   </div>}</section>
  </>}
 </div></main>;
}
