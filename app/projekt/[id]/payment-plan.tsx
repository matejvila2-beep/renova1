"use client";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Quote={id:string;contractor_id:string;total_eur:number;company_name?:string};
type Milestone={id:string;title:string;amount_eur:number;due_date:string|null;sort_order:number;status:"planned"|"in_progress"|"submitted"|"approved"|"changes_requested";completion_note:string|null;review_note:string|null;submitted_at:string|null;reviewed_at:string|null};
type Draft={title:string;amount:string;due_date:string};
type Dispute={id:string;milestone_id:string;reason:string;status:"open"|"responded"|"resolved";contractor_response:string|null;resolution_note:string|null;created_at:string};\ntype Evidence={id:string;dispute_id:string;file_name:string;mime_type:string;file_size_bytes:number;created_at:string;signed_url?:string};
type Payment={id:string;milestone_id:string;status:"creating"|"pending"|"processing"|"paid"|"failed"|"expired"|"refund_pending"|"refunded"|"partially_refunded"|"disputed";amount_eur:number;attempt_number:number};
const money=(value:number)=>value.toLocaleString("hr-HR",{minimumFractionDigits:2,maximumFractionDigits:2})+" €";
const statusLabel:Record<Milestone["status"],string>={planned:"Planirano",in_progress:"U tijeku",submitted:"Čeka potvrdu klijenta",approved:"Potvrđeno",changes_requested:"Potrebne dorade"};

export default function ProjectPaymentPlan({projectId,quote,isClient,userId}:{projectId:string;quote:Quote;isClient:boolean;userId:string}){
 const [rows,setRows]=useState<Milestone[]>([]);
 const [drafts,setDrafts]=useState<Draft[]>([]);
 const [completion,setCompletion]=useState<Record<string,string>>({});
 const [review,setReview]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [disputes,setDisputes]=useState<Dispute[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]);
 const [disputeReason,setDisputeReason]=useState<Record<string,string>>({});
 const [disputeResponse,setDisputeResponse]=useState<Record<string,string>>({});\n const [evidence,setEvidence]=useState<Evidence[]>([]);\n const [uploadingEvidence,setUploadingEvidence]=useState<string|null>(null);
 const total=Number(quote.total_eur||0);
 const draftTotal=useMemo(()=>drafts.reduce((sum,row)=>sum+(Number(row.amount)||0),0),[drafts]);
 async function load(){
  const {data,error}=await createClient().from("project_payment_milestones").select("*").eq("quote_id",quote.id).eq("project_id",projectId).order("sort_order",{ascending:true});
  if(error)throw error;
  setRows((data||[]) as Milestone[]);
  const {data:disputeData,error:disputeError}=await createClient().from("project_milestone_disputes").select("*").eq("project_id",projectId).order("created_at",{ascending:false});
  if(disputeError)throw disputeError;
  setDisputes((disputeData||[]) as Dispute[]);
  const {data:evidenceData,error:evidenceError}=await createClient().from("project_milestone_dispute_evidence").select("id,dispute_id,file_name,mime_type,file_size_bytes,created_at,storage_path").eq("project_id",projectId).order("created_at",{ascending:true});
  if(evidenceError)throw evidenceError;
  const evidenceWithUrls=await Promise.all((evidenceData||[]).map(async(file:any)=>{const {data:link}=await createClient().storage.from("renova-dispute-evidence").createSignedUrl(file.storage_path,900);return {...file,signed_url:link?.signedUrl};}));
  setEvidence(evidenceWithUrls as Evidence[]);
  const {data:paymentData,error:paymentError}=await createClient().from("project_milestone_payments").select("id,milestone_id,status,amount_eur,attempt_number").eq("project_id",projectId).order("attempt_number",{ascending:false});
  if(paymentError)throw paymentError;
  setPayments((paymentData||[]) as Payment[]);
 }
 useEffect(()=>{load().catch(error=>setNotice(error.message||"Ne mogu učitati plan."));},[quote.id]);
 function setDraft(index:number,field:keyof Draft,value:string){setDrafts(current=>current.map((row,i)=>i===index?{...row,[field]:value}:row));}
 function startDraft(){
  const cents=Math.round(total*100);
  const a=Math.round(cents*.3),b=Math.round(cents*.4),c=cents-a-b;
  setDrafts([{title:"Predujam i priprema",amount:(a/100).toFixed(2),due_date:""},{title:"Srednja faza radova",amount:(b/100).toFixed(2),due_date:""},{title:"Završetak i primopredaja",amount:(c/100).toFixed(2),due_date:""}]);
  setNotice("");
 }
 async function savePlan(event:React.FormEvent){
  event.preventDefault();setBusy(true);setNotice("");
  try{
   if(drafts.length<2||drafts.length>12)throw new Error("Plan mora imati od 2 do 12 faza.");
   if(drafts.some(row=>row.title.trim().length<2||!Number.isFinite(Number(row.amount))||Number(row.amount)<=0))throw new Error("Provjeri nazive i iznose svih faza.");
   if(Math.round(draftTotal*100)!==Math.round(total*100))throw new Error("Zbroj faza mora biti jednak prihvaćenoj ponudi ("+money(total)+").");
   const {error}=await createClient().rpc("create_project_payment_plan",{p_quote_id:quote.id,p_milestones:drafts.map(row=>({title:row.title.trim(),amount_eur:Number(Number(row.amount).toFixed(2)),due_date:row.due_date||null}))});
   if(error)throw error;
   await load();setDrafts([]);setNotice("Plan dinamike je spremljen i vidljiv objema stranama.");
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu spremiti plan.");}
  finally{setBusy(false);}
 }
 async function submitMilestone(item:Milestone){
  setBusy(true);setNotice("");
  try{
   const note=completion[item.id]?.trim()||"";
   if(note.length<5)throw new Error("Dodaj kratki opis dovršenih radova (najmanje 5 znakova).");
   const {error}=await createClient().from("project_payment_milestones").update({status:"submitted",completion_note:note,submitted_at:new Date().toISOString()}).eq("id",item.id);
   if(error)throw error;await load();setNotice("Faza je poslana klijentu na pregled.");
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu poslati fazu na pregled.");}
  finally{setBusy(false);}
 }
 async function openDispute(item:Milestone){
  setBusy(true);setNotice("");
  try{
   const reason=disputeReason[item.id]?.trim()||"";
   if(reason.length<10)throw new Error("Opiši problem s najmanje 10 znakova.");
   const {error}=await createClient().from("project_milestone_disputes").insert({milestone_id:item.id,project_id:projectId,opened_by:userId,reason});
   if(error)throw error;await load();setDisputeReason(current=>({...current,[item.id]:""}));setNotice("Prijava neslaganja spremljena. Druga strana može odgovoriti.");
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu otvoriti prijavu.");}
  finally{setBusy(false);}
 }
 async function respondDispute(dispute:Dispute){
  setBusy(true);setNotice("");
  try{
   const response=disputeResponse[dispute.id]?.trim()||"";
   if(response.length<5)throw new Error("Odgovor mora imati najmanje 5 znakova.");
   const {error}=await createClient().from("project_milestone_disputes").update({status:"responded",contractor_response:response,responded_at:new Date().toISOString()}).eq("id",dispute.id);
   if(error)throw error;await load();setNotice("Odgovor je spremljen i dostupan klijentu i administratoru.");
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu poslati odgovor.");}
  finally{setBusy(false);}
 }
 async function uploadDisputeEvidence(dispute:Dispute,file:File){
  setUploadingEvidence(dispute.id);setNotice("");
  try{
   const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
   if(!allowed.includes(file.type))throw new Error("Dopušteni su JPG, PNG, WebP i PDF dokumenti.");
   if(file.size<1||file.size>10*1024*1024)throw new Error("Datoteka mora biti manja od 10 MB.");
   const extension=file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"")||"dat";
   const storagePath=projectId+"/"+dispute.id+"/"+userId+"/"+crypto.randomUUID()+"."+extension;
   const db=createClient();
   const {error:uploadError}=await db.storage.from("renova-dispute-evidence").upload(storagePath,file,{contentType:file.type,upsert:false});
   if(uploadError)throw uploadError;
   const {error:recordError}=await db.from("project_milestone_dispute_evidence").insert({dispute_id:dispute.id,project_id:projectId,uploaded_by:userId,storage_path:storagePath,file_name:file.name.slice(0,180),mime_type:file.type,file_size_bytes:file.size});
   if(recordError)throw recordError;
   await load();setNotice("Dokaz je sigurno priložen prijavi.");
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu priložiti datoteku.");}
  finally{setUploadingEvidence(null);}
 }
 async function startMilestonePayment(item:Milestone){
  setBusy(true);setNotice("");
  try{
   const db=createClient();
   const {data:{session}}=await db.auth.getSession();
   if(!session)throw new Error("Prijavi se ponovno prije plaćanja.");
   const response=await fetch("/api/stripe/milestone-checkout",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({milestoneId:item.id})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||typeof result.url!=="string")throw new Error(result.error||"Ne mogu otvoriti Stripe naplatu.");
   window.location.href=result.url;
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu pokrenuti plaćanje faze.");setBusy(false);}
 }
 async function reviewMilestone(item:Milestone,approved:boolean){
  setBusy(true);setNotice("");
  try{
   const note=review[item.id]?.trim()||"";
   if(!approved&&note.length<5)throw new Error("Zahtjev za doradu treba sadržavati razlog (najmanje 5 znakova).");
   const {error}=await createClient().from("project_payment_milestones").update({status:approved?"approved":"changes_requested",review_note:note||null,reviewed_at:new Date().toISOString()}).eq("id",item.id);
   if(error)throw error;await load();setNotice(approved?"Faza je potvrđena. Ovo nije potvrda bankovne uplate.":"Zahtjev za doradu poslan je izvođaču.");
  }catch(error){setNotice(error instanceof Error?error.message:"Ne mogu spremiti odluku.");}
  finally{setBusy(false);}
 }
 const approvedTotal=rows.filter(row=>row.status==="approved").reduce((sum,row)=>sum+Number(row.amount_eur),0);
 const submittedTotal=rows.filter(row=>row.status==="submitted").reduce((sum,row)=>sum+Number(row.amount_eur),0);
 return <section className="section">
  <h2>Plan faza i dinamika plaćanja</h2>
  <div className="panel">
   <p className="muted">Dogovorite iznose po fazama i pratite predaju i potvrdu radova. Plan je vezan uz prihvaćenu ponudu izvođača {quote.company_name||""}.</p>
   <div className="grid2" style={{marginBottom:14}}>
    <div><small className="muted">Vrijednost prihvaćene ponude</small><h3 style={{margin:"5px 0"}}>{money(total)}</h3></div>
    <div><small className="muted">Faze potvrđene od klijenta</small><h3 style={{margin:"5px 0"}}>{money(approvedTotal)}</h3></div>
   </div>
   {rows.length===0&&isClient&&drafts.length===0&&<><p>Nema dogovorenog plana. Kreiraj raspored koji ukupno odgovara prihvaćenoj ponudi.</p><button type="button" onClick={startDraft}>Predloži plan od 3 faze</button></>}
   {drafts.length>0&&<form className="form" onSubmit={savePlan}>
    <h3>Uredi faze</h3>
    {drafts.map((row,index)=><div className="panel" key={index} style={{padding:12}}>
     <strong>Faza {index+1}</strong>
     <div className="field"><label>Naziv faze</label><input required minLength={2} maxLength={120} value={row.title} onChange={event=>setDraft(index,"title",event.target.value)}/></div>
     <div className="grid2"><div className="field"><label>Iznos (€)</label><input required type="number" min="0.01" max="100000000" step="0.01" value={row.amount} onChange={event=>setDraft(index,"amount",event.target.value)}/></div><div className="field"><label>Planirani datum (opcionalno)</label><input type="date" value={row.due_date} onChange={event=>setDraft(index,"due_date",event.target.value)}/></div></div>
     {drafts.length>2&&<button type="button" className="light" onClick={()=>setDrafts(current=>current.filter((_,i)=>i!==index))}>Ukloni fazu</button>}
    </div>)}
    <button type="button" className="light" disabled={drafts.length>=12} onClick={()=>setDrafts(current=>[...current,{title:"Nova faza",amount:"",due_date:""}])}>+ Dodaj fazu</button>
    <div className="panel"><div style={{display:"flex",justifyContent:"space-between",gap:12}}><strong>Zbroj faza</strong><strong>{money(draftTotal)}</strong></div><small className={Math.round(draftTotal*100)===Math.round(total*100)?"muted":"notice error"}>Razlika prema ponudi: {money(total-draftTotal)}</small></div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button disabled={busy||Math.round(draftTotal*100)!==Math.round(total*100)}>{busy?"Spremam…":"Spremi plan"}</button><button type="button" className="light" onClick={()=>setDrafts([])}>Odustani</button></div>
   </form>}
   {rows.length>0&&<><div className="list" style={{marginTop:16}}>
    {rows.map(item=><article className="item" key={item.id} style={{alignItems:"flex-start"}}>
     <div style={{flex:1,minWidth:0}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{item.sort_order}. {item.title}</strong><span className="pill">{statusLabel[item.status]}</span></div>
      <h3 style={{margin:"7px 0"}}>{money(Number(item.amount_eur))}</h3>
      <small className="muted">{item.due_date?"Planirano: "+new Date(item.due_date+"T12:00:00").toLocaleDateString("hr-HR"):"Datum nije zadan"}</small>
      {item.completion_note&&<p style={{whiteSpace:"pre-wrap"}}><strong>Izvještaj izvođača:</strong><br/>{item.completion_note}</p>}{(()=>{const payment=payments.find(p=>p.milestone_id===item.id);return isClient&&item.status==="approved"?<div className="panel" style={{marginTop:12,padding:12}}>{payment?.status==="paid"?<strong>✓ Uplata je potvrđena putem Stripea.</strong>:payment?.status==="refund_pending"?<p className="muted" style={{margin:0}}>Povrat je u obradi kod Stripea. Nova naplata je blokirana dok Stripe ne potvrdi ishod.</p>:payment?.status==="disputed"||payment?.status==="refunded"||payment?.status==="partially_refunded"?<p className="muted" style={{margin:0}}>Uplata je u sporu ili je vraćena djelomično/u cijelosti. Nova naplata je blokirana; potrebno je ručno razriješiti stanje.</p>:payment?.status==="pending"?<><p className="muted" style={{margin:"0 0 8px"}}>Za ovu fazu već postoji otvorena Stripe sesija.</p><button type="button" disabled={busy} onClick={()=>startMilestonePayment(item)}>{busy?"Provjeravam Stripe…":"Nastavi plaćanje ↗"}</button></>:payment?.status==="processing"||payment?.status==="creating"?<p className="muted" style={{margin:0}}>Plaćanje se provjerava. Nemoj pokretati novu uplatu dok se status ne uskladi.</p>:<><p className="muted" style={{margin:"0 0 8px"}}>Faza je potvrđena. Iznos za plaćanje: {money(Number(item.amount_eur))}.</p><button type="button" disabled={busy} onClick={()=>startMilestonePayment(item)}>{busy?"Otvaram Stripe…":"Plati fazu putem Stripea ↗"}</button></>}</div>:null;})()}
      {isClient&&["submitted","approved","changes_requested"].includes(item.status)&&!disputes.some(d=>d.milestone_id===item.id&&d.status!=="resolved")&&<div className="form" style={{marginTop:12}}><div className="field"><label>Prijavi neslaganje (ako radovi ne odgovaraju dogovoru)</label><textarea rows={2} maxLength={2000} value={disputeReason[item.id]||""} onChange={event=>setDisputeReason(current=>({...current,[item.id]:event.target.value}))} placeholder="Opiši što nije izvedeno prema dogovoru…"/></div><button type="button" className="light" disabled={busy} onClick={()=>openDispute(item)}>Otvori prijavu neslaganja</button></div>}
      {item.review_note&&<p className="muted" style={{whiteSpace:"pre-wrap"}}><strong>Napomena klijenta:</strong> {item.review_note}</p>}
      {disputes.filter(dispute=>dispute.milestone_id===item.id).map(dispute=><div className="panel" key={dispute.id} style={{marginTop:12,padding:12,borderLeft:"3px solid #b7791f"}}>
       <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><strong>Prijava neslaganja</strong><span className="pill">{dispute.status==="open"?"Čeka odgovor izvođača":dispute.status==="responded"?"Odgovoreno · čeka rješenje":"Razriješeno"}</span></div>
       <small className="muted">Otvoreno {new Date(dispute.created_at).toLocaleString("hr-HR")}</small>
       <p style={{whiteSpace:"pre-wrap"}}><strong>Opis klijenta:</strong> {dispute.reason}</p>
       {dispute.contractor_response&&<p style={{whiteSpace:"pre-wrap"}}><strong>Odgovor izvođača:</strong> {dispute.contractor_response}</p>}
       {dispute.resolution_note&&<p style={{whiteSpace:"pre-wrap"}}><strong>Zaključak administratora:</strong> {dispute.resolution_note}</p>}
       <div style={{marginTop:10}}>
        <strong>Priloženi dokazi ({evidence.filter(file=>file.dispute_id===dispute.id).length})</strong>
        {evidence.filter(file=>file.dispute_id===dispute.id).map(file=><div key={file.id} style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",padding:"7px 0"}}><a href={file.signed_url||"#"} target="_blank" rel="noreferrer">{file.file_name}</a><small className="muted">{(file.file_size_bytes/1024/1024).toFixed(2)} MB · {new Date(file.created_at).toLocaleString("hr-HR")}</small></div>)}
        <label className="btn light" style={{display:"inline-block",marginTop:8,cursor:"pointer"}}>{uploadingEvidence===dispute.id?"Prilažem…":"＋ Priloži fotografiju ili PDF"}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={!!uploadingEvidence} style={{display:"none"}} onChange={event=>{const file=event.target.files?.[0];if(file)void uploadDisputeEvidence(dispute,file);event.currentTarget.value="";}}/></label>
        <small className="muted" style={{display:"block",marginTop:5}}>Privatno vidljivo samo sudionicima projekta i administratoru. JPG, PNG, WebP ili PDF · do 10 MB.</small>
       </div>
       {!isClient&&userId===quote.contractor_id&&dispute.status==="open"&&<div className="form"><div className="field"><label>Odgovor izvođača</label><textarea rows={3} maxLength={2000} value={disputeResponse[dispute.id]||""} onChange={event=>setDisputeResponse(current=>({...current,[dispute.id]:event.target.value}))} placeholder="Odgovori na navode klijenta i navedi što predlažeš…"/></div><button type="button" disabled={busy} onClick={()=>respondDispute(dispute)}>Pošalji odgovor</button></div>}
      </div>)}
      {isClient&&item.status==="submitted"&&<div className="form" style={{marginTop:12}}><div className="field"><label>Napomena (obavezna ako tražiš doradu)</label><textarea rows={2} maxLength={1000} value={review[item.id]||""} onChange={event=>setReview(current=>({...current,[item.id]:event.target.value}))}/></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" disabled={busy} onClick={()=>reviewMilestone(item,true)}>Potvrdi fazu</button><button type="button" className="light" disabled={busy} onClick={()=>reviewMilestone(item,false)}>Zatraži doradu</button></div></div>}
      {!isClient&&userId===quote.contractor_id&&["planned","in_progress","changes_requested"].includes(item.status)&&<div className="form" style={{marginTop:12}}><div className="field"><label>Što je završeno u ovoj fazi?</label><textarea rows={2} maxLength={2000} value={completion[item.id]||""} onChange={event=>setCompletion(current=>({...current,[item.id]:event.target.value}))} placeholder="Opiši izvedene radove i što klijent treba pregledati…"/></div><button type="button" disabled={busy} onClick={()=>submitMilestone(item)}>Pošalji na potvrdu klijentu</button></div>}
     </div>
    </article>)}
   </div>
   <div className="panel" style={{marginTop:14}}><strong>Pregled statusa</strong><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginTop:8}}><span className="muted">Čeka pregled</span><strong>{money(submittedTotal)}</strong></div><small className="muted">Potvrda faze evidentira pregled radova, ne uplatu novca.</small></div>
   </>}
   {notice&&<p className="notice" role="status" style={{marginTop:12}}>{notice}</p>}
   <p className="muted" style={{fontSize:12,marginTop:14}}>Važno: RENOVA u ovoj fazi samo evidentira dogovorene iznose i potvrde izvedenih radova. Ne prima, ne čuva i ne prenosi novac; status „Potvrđeno” nije dokaz bankovne uplate niti escrow zaštita.</p>
  </div>
 </section>;
}
