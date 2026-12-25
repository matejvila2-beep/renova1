"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {useParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import ExternalQuotePanel from "./external-quote-panel";
import ProjectPaymentPlan from "./payment-plan";

type ProjectUpdate={id:string;title:string;body:string|null;photo_paths:string[];created_at:string};
type ProjectTask={id:string;phase:string;title:string;weight:number;is_completed:boolean;completion_requested_at:string|null;completion_requested_by:string|null;created_by:string;created_at:string;planned_start:string|null;planned_end:string|null;estimated_cost_eur:number;actual_start:string|null;actual_end:string|null;actual_cost_eur:number|null;actual_notes:string|null};
type ProjectEstimate={id:string;generation_method:string;model:string|null;estimated_cost_min_eur:number|null;estimated_cost_max_eur:number|null;estimated_work_days_min:number|null;estimated_work_days_max:number|null;estimated_calendar_days_min:number|null;estimated_calendar_days_max:number|null;confidence:string;assumptions:string[];exclusions:string[];phases:any[];price_sources:any[];generated_at:string};
type ProjectExpense={id:string;category:string;title:string;vendor:string|null;amount_eur:number;expense_date:string;notes:string|null;created_by:string;receipt_path:string|null;receipt_url?:string|null};
type ProjectMessage={id:string;sender_id:string;body:string;created_at:string;attachment_path:string|null;attachment_name:string|null;attachment_mime_type:string|null;attachment_size_bytes:number|null;attachment_url?:string|null};
type Quote={id:string;contractor_id:string;total_eur:number;description:string|null;status:string;created_at?:string;company_name?:string};
type ContractorInterest={id:string;project_id:string;contractor_id:string;proposed_start_date:string|null;proposed_end_date:string|null;message:string|null;status:string;created_at:string;company_name?:string};
type QuoteLineItem={id:string;quote_id:string;name:string;category:string;quantity:number;unit:string;unit_price_eur:number;vat_rate_percent:number;price_includes_vat:boolean;line_total_eur:number};
type ProjectChangeOrder={id:string;project_id:string;contractor_id:string;client_id:string;title:string;reason:string;items:{name:string;quantity:number;unit:string;unit_price_eur:number;vat_rate_percent:number}[];total_delta_eur:number;additional_days:number|null;status:"pending"|"accepted"|"rejected";decision_note:string|null;created_at:string;decided_at:string|null};
type ProjectScheduleChange={id:string;project_id:string;task_id:string;contractor_id:string;client_id:string;original_start:string|null;original_end:string|null;proposed_start:string;proposed_end:string;reason:string;status:"pending"|"accepted"|"rejected";decision_note:string|null;created_at:string;decided_at:string|null};
type Photo={path:string;url:string;title:string;created_at:string};
type WorkItem={key:string;name:string;quantity:string;unit:string;unitPrice:string;category:string;vatRate:string;priceIncludesVat:boolean};

const newItem=():WorkItem=>({key:crypto.randomUUID(),name:"",quantity:"1",unit:"kom",unitPrice:"",category:"radovi",vatRate:"25",priceIncludesVat:true});

export default function Projekt(){
 const {id}=useParams<{id:string}>();
 const [project,setProject]=useState<any>(null);
 const [projectEstimate,setProjectEstimate]=useState<ProjectEstimate|null>(null);
 const [planBusy,setPlanBusy]=useState(false);
 const [profile,setProfile]=useState<any>(null);
 const [quotes,setQuotes]=useState<Quote[]>([]);
 const [interests,setInterests]=useState<ContractorInterest[]>([]);
 const [interestStart,setInterestStart]=useState("");const [interestEnd,setInterestEnd]=useState("");const [interestMessage,setInterestMessage]=useState("");const [interestBusy,setInterestBusy]=useState(false);
 const [quoteLineItems,setQuoteLineItems]=useState<QuoteLineItem[]>([]);
 const [updates,setUpdates]=useState<ProjectUpdate[]>([]);
 const [tasks,setTasks]=useState<ProjectTask[]>([]);
 const [taskTitle,setTaskTitle]=useState("");
 const [taskPhase,setTaskPhase]=useState("Priprema");
 const [taskWeight,setTaskWeight]=useState("1");
 const [taskStart,setTaskStart]=useState("");
 const [taskEnd,setTaskEnd]=useState("");
 const [taskCost,setTaskCost]=useState("0");
 const [beforePhoto,setBeforePhoto]=useState("");
 const [afterPhoto,setAfterPhoto]=useState("");
 const [taskBusy,setTaskBusy]=useState(false);
 const [messages,setMessages]=useState<ProjectMessage[]>([]);
 const [photos,setPhotos]=useState<Photo[]>([]);
 const [expenses,setExpenses]=useState<ProjectExpense[]>([]);
 const [isProjectMember,setIsProjectMember]=useState(false);
 const [expenseTitle,setExpenseTitle]=useState("");
 const [expenseCategory,setExpenseCategory]=useState("materijal");
 const [expenseVendor,setExpenseVendor]=useState("");
 const [expenseAmount,setExpenseAmount]=useState("");
 const [expenseDate,setExpenseDate]=useState(new Date().toISOString().slice(0,10));
 const [expenseNotes,setExpenseNotes]=useState("");
 const [receiptFile,setReceiptFile]=useState<File|null>(null);
 const [expenseBusy,setExpenseBusy]=useState(false);
 const [items,setItems]=useState<WorkItem[]>([newItem()]);
 const [quoteBusy,setQuoteBusy]=useState(false);
 const [quoteDecisionBusy,setQuoteDecisionBusy]=useState(false);
 const [changeOrders,setChangeOrders]=useState<ProjectChangeOrder[]>([]);
 const [scheduleChanges,setScheduleChanges]=useState<ProjectScheduleChange[]>([]);
 const [scheduleTaskId,setScheduleTaskId]=useState("");
 const [scheduleProposalStart,setScheduleProposalStart]=useState("");
 const [scheduleProposalEnd,setScheduleProposalEnd]=useState("");
 const [scheduleReason,setScheduleReason]=useState("");
 const [scheduleBusy,setScheduleBusy]=useState(false);
 const [scheduleDecisionNote,setScheduleDecisionNote]=useState("");
 const [chatLive,setChatLive]=useState(false);
 const [scheduleFeatureAvailable,setScheduleFeatureAvailable]=useState(true);

 const [changeTitle,setChangeTitle]=useState("");
 const [changeReason,setChangeReason]=useState("");
 const [changeItemName,setChangeItemName]=useState("");
 const [changeQuantity,setChangeQuantity]=useState("1");
 const [changeUnit,setChangeUnit]=useState("kom");
 const [changeUnitPrice,setChangeUnitPrice]=useState("");
 const [changeVat,setChangeVat]=useState("25");
 const [changeDays,setChangeDays]=useState("");
 const [changeBusy,setChangeBusy]=useState(false);
 const [changeDecisionNote,setChangeDecisionNote]=useState("");
 const [description,setDescription]=useState("");
 const [note,setNote]=useState("");
 const [msg,setMsg]=useState("");
 const [chatFile,setChatFile]=useState<File|null>(null);
 const [chatBusy,setChatBusy]=useState(false);
 const [chatAttachmentsAvailable,setChatAttachmentsAvailable]=useState(true);
 const [files,setFiles]=useState<File[]>([]);
 const [uploading,setUploading]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 const [review,setReview]=useState<any>(null);
 const [reviewRating,setReviewRating]=useState("5");
 const [reviewComment,setReviewComment]=useState("");
 const [reviewBusy,setReviewBusy]=useState(false);
 const [completionConfirmed,setCompletionConfirmed]=useState(false);
 const [actualOutcome,setActualOutcome]=useState<any>(null);
 const [actualOutcomeAvailable,setActualOutcomeAvailable]=useState(true);
 const [actualStartDate,setActualStartDate]=useState("");
 const [actualEndDate,setActualEndDate]=useState("");
 const [actualFinalTotal,setActualFinalTotal]=useState("");
 const [actualShareConsent,setActualShareConsent]=useState(false);
 const [actualOutcomeBusy,setActualOutcomeBusy]=useState(false);

 async function generateAiPlan(){
  setPlanBusy(true);setError("");setSuccess("");
  try{
   const db=createClient();const {data:{session}}=await db.auth.getSession();
   if(!session?.access_token)throw new Error("Prijavi se ponovno kako bi izradio AI plan.");
   const response=await fetch("/api/projects/estimate-plan",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({projectId:id})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload.error||"AI procjena nije uspjela.");
   setSuccess("AI plan faza i procjena spremljeni su uz projekt.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu izraditi AI plan.");}
  finally{setPlanBusy(false);}
 }
 async function saveTaskActuals(task:ProjectTask){
  if(!client)return;
  setTaskBusy(true);setError("");setSuccess("");
  try{
   const db=createClient();
   const {error}=await db.from("project_tasks").update({
    actual_start:task.actual_start||null,actual_end:task.actual_end||null,
    actual_cost_eur:task.actual_cost_eur===null||task.actual_cost_eur===undefined?null:Number(task.actual_cost_eur),
    actual_notes:task.actual_notes||null,
   }).eq("id",task.id).eq("project_id",id);
   if(error)throw error;
   setSuccess("Stvarni trošak i trajanje faze su spremljeni.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti stvarne podatke faze.");}
  finally{setTaskBusy(false);}
 }
 async function load(){
  const db=createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user){location.href="/prijava";return;}
  const [p,me,q,u,m,ex,member,rv]=await Promise.all([
   db.from("projects").select("*").eq("id",id).single(),
   db.from("profiles").select("*").eq("id",user.id).single(),
   db.from("quotes").select("*").eq("project_id",id).order("created_at",{ascending:false}),
   db.from("project_updates").select("*").eq("project_id",id).order("created_at",{ascending:false}),
   db.from("project_messages").select("*").eq("project_id",id).order("created_at",{ascending:true}),
   db.from("project_expenses").select("*").eq("project_id",id).order("expense_date",{ascending:false}),
   db.from("project_members").select("user_id").eq("project_id",id).eq("user_id",user.id).maybeSingle(),
      db.from("contractor_reviews").select("*").eq("project_id",id).maybeSingle()
  ]);
  if(p.error)throw p.error;if(me.error)throw me.error;if(q.error)throw q.error;if(u.error)throw u.error;if(m.error)throw m.error;
  const {data:taskRows,error:taskError}=await db.from("project_tasks").select("*").eq("project_id",id).order("created_at",{ascending:true});
  if(taskError)throw taskError;
  const contractorIds=Array.from(new Set((q.data||[]).map((item:any)=>item.contractor_id).filter(Boolean)));
  const {data:contractors,error:contractorsError}=contractorIds.length
   ? await db.from("contractor_profiles").select("user_id,company_name").in("user_id",contractorIds)
   : {data:[] as any[],error:null};
  if(contractorsError)throw contractorsError;
  const companyNames=new Map((contractors||[]).map((item:any)=>[item.user_id,item.company_name]));
  const enrichedQuotes=(q.data||[]).map((item:any)=>({...item,company_name:companyNames.get(item.contractor_id)||"Izvođač"}));
  const quoteIds=enrichedQuotes.map((item:any)=>item.id);
  const {data:lineRows,error:lineItemsLoadError}=quoteIds.length
   ? await db.from("quote_line_items").select("*").in("quote_id",quoteIds)
   : {data:[] as QuoteLineItem[],error:null};
  if(lineItemsLoadError)throw lineItemsLoadError;
  if(ex.error)throw ex.error;if(member.error)throw member.error;if(rv.error)throw rv.error;
  if(p.data.client_id===user.id||member.data){
   await db.from("notifications").update({read_at:new Date().toISOString()})
    .eq("user_id",user.id).eq("project_id",id).eq("notification_type","new_project_message").is("read_at",null);
  }
  const estimateResult=await db.from("project_estimates").select("*").eq("project_id",id).maybeSingle();
  const estimateSchemaMissing=!!estimateResult.error&&["42P01","PGRST205","PGRST200"].includes(estimateResult.error.code||"");
  if(estimateResult.error&&!estimateSchemaMissing)throw estimateResult.error;
  setProjectEstimate((estimateResult.data||null) as ProjectEstimate|null);
  const changeOrderResult=await db.from("project_change_orders").select("*").eq("project_id",id).order("created_at",{ascending:false});
  const changeOrderSchemaMissing=!!changeOrderResult.error&&["42P01","PGRST205","PGRST200"].includes(changeOrderResult.error.code||"");
  if(changeOrderResult.error&&!changeOrderSchemaMissing)throw changeOrderResult.error;
  setChangeOrders((changeOrderResult.data||[]) as ProjectChangeOrder[]);
  const outcomeResult=await db.from("project_actual_outcomes").select("*").eq("project_id",id).maybeSingle();
  const outcomeSchemaMissing=!!outcomeResult.error&&["42P01","PGRST205","PGRST200"].includes(outcomeResult.error.code||"");
  if(outcomeResult.error&&!outcomeSchemaMissing)throw outcomeResult.error;
  setActualOutcomeAvailable(!outcomeSchemaMissing);setActualOutcome(outcomeResult.data||null);
  const {data:interestRows,error:interestError}=await db.from("contractor_interests").select("*").eq("project_id",id).order("created_at",{ascending:false});
  if(interestError)throw interestError;
  const interestContractorIds=(interestRows||[]).map((item:any)=>item.contractor_id);
  const {data:interestProfiles,error:interestProfilesError}=interestContractorIds.length
   ? await db.from("contractor_profiles").select("user_id,company_name").in("user_id",interestContractorIds)
   : {data:[] as any[],error:null};
  if(interestProfilesError)throw interestProfilesError;
  const interestNames=new Map((interestProfiles||[]).map((item:any)=>[item.user_id,item.company_name]));
  setInterests((interestRows||[]).map((item:any)=>({...item,company_name:interestNames.get(item.contractor_id)||"Izvođač"})));
  setIsProjectMember(!!member.data);
  const expenseRows=(ex.data||[]) as ProjectExpense[];
  const expensesWithUrls=await Promise.all(expenseRows.map(async item=>{
   if(!item.receipt_path)return {...item,receipt_url:null};
   const {data,error}=await db.storage.from("project-photos").createSignedUrl(item.receipt_path,3600);
   return {...item,receipt_url:error?null:data.signedUrl};
  }));
  const scheduleChangeResult=await db.from("project_schedule_change_requests").select("*").eq("project_id",id).order("created_at",{ascending:false});
  const scheduleChangeSchemaMissing=!!scheduleChangeResult.error&&["42P01","PGRST205","PGRST200"].includes(scheduleChangeResult.error.code||"");
  if(scheduleChangeResult.error&&!scheduleChangeSchemaMissing)throw scheduleChangeResult.error;
  setScheduleFeatureAvailable(!scheduleChangeSchemaMissing);
  setScheduleChanges((scheduleChangeResult.data||[]) as ProjectScheduleChange[]);
  const attachmentSchema=await db.from("project_messages").select("attachment_path").eq("project_id",id).limit(1);
  const attachmentSchemaMissing=!!attachmentSchema.error&&["42703","PGRST204","PGRST200"].includes(attachmentSchema.error.code||"");
  if(attachmentSchema.error&&!attachmentSchemaMissing)throw attachmentSchema.error;
  setChatAttachmentsAvailable(!attachmentSchemaMissing);
  const chatRows=await Promise.all((m.data||[]).map(async (row:any)=>{
   if(!row.attachment_path)return {...row,attachment_url:null};
   const {data}=await db.storage.from("project-chat").createSignedUrl(row.attachment_path,3600);
   return {...row,attachment_url:data?.signedUrl||null};
  }));
  setProject(p.data);setProfile(me.data);setReview(rv.data);setQuotes(enrichedQuotes);setQuoteLineItems((lineRows||[]) as QuoteLineItem[]);setUpdates(u.data||[]);setTasks((taskRows||[]) as ProjectTask[]);setMessages(chatRows as ProjectMessage[]);setExpenses(expensesWithUrls);
  const paths=(u.data||[]).flatMap((item:ProjectUpdate)=> (item.photo_paths||[]).map(path=>({path,title:item.title,created_at:item.created_at})));
  const signed=await Promise.all(paths.map(async (photo:any)=>{const {data,error}=await db.storage.from("project-photos").createSignedUrl(photo.path,3600);return error?null:{...photo,url:data.signedUrl};}));
  setPhotos(signed.filter(Boolean) as Photo[]);
 }
 useEffect(()=>{if(new URLSearchParams(window.location.search).get("plan")==="greska")setError("Projekt je kreiran, ali početni raspored nije spremljen. Možeš ručno dodati zadatke u projektu.");load().catch(e=>setError(e.message));},[id]);
 useEffect(()=>{
  if(!(profile?.role==="client"||isProjectMember))return;
  const db=createClient();
  const channel=db.channel("project-chat-"+id)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"project_messages",filter:"project_id=eq."+id},payload=>{
    const incoming=payload.new as ProjectMessage;
    const hydrate=async()=>{
     let attachment_url:string|null=null;
     if(incoming.attachment_path){const {data}=await db.storage.from("project-chat").createSignedUrl(incoming.attachment_path,3600);attachment_url=data?.signedUrl||null;}
     setMessages(current=>current.some(item=>item.id===incoming.id)?current:[...current,{...incoming,attachment_url}].sort((a,b)=>a.created_at.localeCompare(b.created_at)));
    };
    void hydrate();
   })
   .subscribe(status=>setChatLive(status==="SUBSCRIBED"));
  return ()=>{setChatLive(false);void db.removeChannel(channel);};
 },[id,profile?.role,isProjectMember]);


 const lineItems=useMemo(()=>items.map(item=>({...item,quantityNumber:Number(item.quantity),priceNumber:Number(item.unitPrice),vatRateNumber:Number(item.vatRate)})),[items]);
 const roundMoney=(value:number)=>Math.round((value+Number.EPSILON)*100)/100;
 const pricedItems=lineItems.map(item=>{
  const base=item.quantityNumber*item.priceNumber;
  const rate=item.vatRateNumber/100;
  const gross=item.priceIncludesVat?base:base*(1+rate);
  const net=item.priceIncludesVat?(rate>0?base/(1+rate):base):base;
  const grossRounded=roundMoney(gross);const netRounded=roundMoney(net);
  return {...item,net:netRounded,vat:roundMoney(grossRounded-netRounded),gross:grossRounded};
 });
 const totalNet=roundMoney(pricedItems.reduce((sum,item)=>sum+item.net,0));
 const totalVat=roundMoney(pricedItems.reduce((sum,item)=>sum+item.vat,0));
 const total=roundMoney(pricedItems.reduce((sum,item)=>sum+item.gross,0));
 const validItems=lineItems.filter(item=>item.name.trim().length>=2&&item.name.trim().length<=70&&item.unit.trim().length>0&&item.unit.trim().length<=8&&Number.isFinite(item.quantityNumber)&&item.quantityNumber>0&&item.quantityNumber<=1000000&&Number.isFinite(item.priceNumber)&&item.priceNumber>=0&&item.priceNumber<=100000000&&["25","13","5","0"].includes(item.vatRate)&&item.unitPrice!=="");
 function updateItem(key:string,field:keyof WorkItem,value:string){setItems(current=>current.map(item=>item.key===key?{...item,[field]:value}:item));}
 function formatEUR(value:number){return value.toLocaleString("hr-HR",{minimumFractionDigits:2,maximumFractionDigits:2})+" €";}
 function exportQuotePdf(q:Quote){
  const popup=window.open("","_blank");
  if(!popup){setError("Preglednik je blokirao PDF ponude. Dopusti skočne prozore za ovu stranicu i pokušaj ponovno.");return;}
  const esc=(value:unknown)=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char] as string));
  const money=(value:number)=>formatEUR(Number(value)||0);
  const rows=(q.description||"Ponuda nema dodatni opis.").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const detail=rows.map(line=>"<div class='line'>"+esc(line)+"</div>").join("");
  const itemsForQuote=quoteLineItems.filter(item=>item.quote_id===q.id);
  const calculations=itemsForQuote.map(item=>{
   const base=Number(item.quantity)*Number(item.unit_price_eur);
   const rate=Number(item.vat_rate_percent)||0;
   const gross=item.price_includes_vat?base:base*(1+rate/100);
   const net=item.price_includes_vat?(rate>0?base/(1+rate/100):base):base;
   const grossRounded=roundMoney(gross);const netRounded=roundMoney(net);
   return {item,net:netRounded,vat:roundMoney(grossRounded-netRounded),gross:grossRounded};
  });
  const netTotal=roundMoney(calculations.reduce((sum,row)=>sum+row.net,0));
  const vatTotal=roundMoney(calculations.reduce((sum,row)=>sum+row.vat,0));
  const grossTotal=Number(q.total_eur||0);
  const itemTable=calculations.length?`<table><thead><tr><th>Stavka</th><th>Količina</th><th>Jed. cijena</th><th>PDV</th><th>Neto</th><th>Iznos PDV-a</th><th>Ukupno</th></tr></thead><tbody>${calculations.map(({item,net,vat,gross})=>`<tr><td>${esc(item.name)}<small>${esc(item.category)} · ${item.price_includes_vat?"PDV uključen u cijenu":"PDV obračunat dodatno"}</small></td><td>${esc(item.quantity)} ${esc(item.unit)}</td><td>${money(Number(item.unit_price_eur))}</td><td>${esc(item.vat_rate_percent)}%</td><td>${money(net)}</td><td>${money(vat)}</td><td><strong>${money(gross)}</strong></td></tr>`).join("")}</tbody></table><div class="vat-summary"><div><span>Neto iznos</span><strong>${money(netTotal)}</strong></div><div><span>Ukupno PDV</span><strong>${money(vatTotal)}</strong></div></div>`:"<p class='muted'>Za ovu stariju ponudu nisu spremljene strukturirane stavke i podaci o PDV-u. Prikazan je izvorni iznos ponude bez naknadnog nagađanja poreznog obračuna.</p>";
  const date=new Date(q.created_at||Date.now()).toLocaleDateString("hr-HR");
  popup.document.open();
  popup.document.write(`<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RENOVA ponuda — ${esc(project.title)}</title><style>
   *{box-sizing:border-box}body{font:13px Arial,sans-serif;color:#202522;margin:34px;line-height:1.5}.top{display:flex;justify-content:space-between;border-bottom:3px solid #234b3b;padding-bottom:18px}.brand{font-size:28px;font-weight:800;letter-spacing:-1px;color:#234b3b}.brand span{color:#8ba83d}.muted{color:#66716b}.meta{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:24px 0}.card{background:#f5f7f3;border-radius:10px;padding:14px}.label{font-size:10px;text-transform:uppercase;letter-spacing:1.5px;color:#6b8650;font-weight:bold}.line{padding:7px 0;border-bottom:1px solid #e6ebe5;white-space:pre-wrap;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:11px}th{text-align:left;background:#f1f4ef;color:#425449}th,td{padding:9px 7px;border-bottom:1px solid #e1e7e0;vertical-align:top}td small{display:block;color:#66716b;margin-top:3px}.vat-summary{display:flex;justify-content:flex-end;gap:26px;margin:14px 0}.vat-summary div{display:grid;gap:4px}.total{margin-top:20px;background:#203d31;color:white;padding:18px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;font-size:17px}.total strong{font-size:25px}.notes{margin-top:24px;font-size:11px;color:#66716b}.foot{margin-top:36px;padding-top:12px;border-top:1px solid #ddd;font-size:10px;color:#66716b}@media(max-width:600px){body{margin:18px}.meta{grid-template-columns:1fr}table{font-size:9px}th,td{padding:5px 3px}}@media print{body{margin:16mm}.total,.card,th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style></head><body>
   <div class="top"><div><div class="brand">RENOVA<span>.</span></div><div class="muted">Ponuda za radove i materijal</div></div><div style="text-align:right"><div class="label">Ponuda</div><strong>#${esc(q.id.slice(0,8).toUpperCase())}</strong><div class="muted">${esc(date)}</div></div></div>
   <h1 style="font-size:24px;margin:26px 0 4px">Ponuda za renovaciju</h1><p class="muted" style="margin-top:0">${esc(project.title)}</p>
   <div class="meta"><div class="card"><div class="label">Izvođač</div><strong>${esc(q.company_name||"RENOVA izvođač")}</strong><div class="muted">Podaci izvođača dostupni su na RENOVA profilu.</div></div><div class="card"><div class="label">Projekt</div><strong>${esc(project.title)}</strong><div class="muted">${esc(project.city||"")} · ${esc(project.property_type||"")} · ${esc(project.area_m2||"")} m²</div></div></div>
   <h2 style="font-size:16px">Stavke i obračun</h2>${itemTable}
   <h2 style="font-size:16px;margin-top:24px">Opis i uvjeti</h2><div>${detail}</div>
   <div class="total"><span>UKUPNO ZA PONUDU</span><strong>${money(grossTotal)}</strong></div>
   <div class="notes"><strong>Napomene:</strong><br>PDV je prikazan prema stopama i načinu unosa cijene za svaku stavku. Rok valjanosti ponude, rokovi izvođenja, dinamika plaćanja i jamstveni uvjeti vrijede samo ako su izričito navedeni u opisu ponude. Prije prihvaćanja usuglasite opseg radova, materijale i komercijalne uvjete. Ovaj dokument prikazuje podatke unesene u RENOVA-u i nije zaseban ugovor.</div>
   <div class="foot">Dokument izrađen putem platforme RENOVA · ${esc(new Date().toLocaleString("hr-HR"))}</div>
   <script>window.onload=()=>setTimeout(()=>window.print(),250);</script></body></html>`);
  popup.document.close();
 }

 async function offer(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");setQuoteBusy(true);
  try{
   if(validItems.length!==items.length||items.length===0)throw new Error("Provjeri sve stavke radova.");
   if(!Number.isFinite(total)||total<=0)throw new Error("Ukupna cijena mora biti veća od 0 €.");
   if(total>100000000)throw new Error("Ukupna cijena je previsoka. Provjeri unesene iznose.");
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const fullDescription=[description.trim()||"Ponuda radova i materijala.", "",`NETO: ${formatEUR(totalNet)}`,`PDV: ${formatEUR(totalVat)}`,`UKUPNO S PDV-om: ${formatEUR(total)}`].join("\n").slice(0,2950);
   const {error}=await db.rpc("submit_contractor_quote",{p_project_id:id,p_total_eur:Number(total.toFixed(2)),p_description:fullDescription,p_items:pricedItems.map(item=>({name:item.name.trim(),category:item.category,quantity:item.quantityNumber,unit:item.unit.trim(),unit_price_eur:Number(item.priceNumber.toFixed(2)),vat_rate_percent:Number(item.vatRate),price_includes_vat:item.priceIncludesVat,line_total_eur:Number(item.gross.toFixed(2))}))});
   if(error)throw error;
   setItems([newItem()]);setDescription("");setSuccess("Ponuda je poslana klijentu.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri slanju ponude.");}
  finally{setQuoteBusy(false);}
 }
 async function expressInterest(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  const today=new Date();const todayString=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  if(interestStart&&interestStart<todayString){setError("Početak radova ne može biti u prošlosti. Odaberi današnji ili budući datum.");return;}
  if(interestEnd&&interestEnd<todayString){setError("Završetak radova ne može biti u prošlosti.");return;}
  if(interestStart&&interestEnd&&interestEnd<interestStart){setError("Završetak radova ne može biti prije početka.");return;}
  setInterestBusy(true);
  try{const db=createClient();const {error}=await db.rpc("express_contractor_interest",{p_project_id:id,p_start_date:interestStart||null,p_end_date:interestEnd||null,p_message:interestMessage.trim()||null});if(error)throw error;setSuccess("Interes je poslan klijentu. On odlučuje želi li nastaviti s tobom.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu poslati interes.");}finally{setInterestBusy(false);}
 }
 async function decideInterest(interestId:string,decision:"accepted"|"declined"){
  setError("");setSuccess("");setInterestBusy(true);
  try{const db=createClient();const {error}=await db.rpc("decide_contractor_interest",{p_interest_id:interestId,p_decision:decision});if(error)throw error;setSuccess(decision==="accepted"?"Interes je prihvaćen. Izvođač sada može sudjelovati u razgovoru; izmjene projekta ostaju pod tvojom kontrolom.":"Interes je odbijen.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti odluku.");}finally{setInterestBusy(false);}
 }
 async function decide(qid:string,status:"accepted"|"rejected"){
  const quote=quotes.find(item=>item.id===qid);
  if(!client||!quote||quote.status!=="sent"||project?.status==="quoted"||project?.status==="in_progress"||project?.status==="completed"||project?.status==="cancelled"){
   setError("Ova ponuda više nije dostupna za odluku. Osvježi projekt i provjeri trenutačni status.");
   return;
  }
  const amount=formatEUR(Number(quote.total_eur));
  const prompt=status==="accepted"
   ? "Prihvaćanjem ponude izvođača "+(quote.company_name||"")+" u iznosu "+amount+" odabireš ga za ovaj projekt. Jesi li provjerio/la opseg radova, materijale, PDV i rokove?"
   : "Želiš li odbiti ponudu izvođača "+(quote.company_name||"")+" u iznosu "+amount+"? Ova odluka šalje se izvođaču.";
  if(!window.confirm(prompt))return;
  setError("");setSuccess("");setQuoteDecisionBusy(true);
  try{
   const db=createClient();
   const {data:updatedQuote,error}=await db.from("quotes").update({status}).eq("id",qid).eq("status","sent").select("id").maybeSingle();
   if(error)throw error;
   if(!updatedQuote)throw new Error("Ponuda je u međuvremenu promijenjena. Osvježi projekt prije nove odluke.");
   setSuccess(status==="accepted"?"Ponuda je prihvaćena. Provjeri dogovorene rokove i sljedeće korake s izvođačem.":"Ponuda je odbijena.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri odluci.");}
  finally{setQuoteDecisionBusy(false);}
 }
 async function submitChangeOrder(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  const quantity=Number(changeQuantity),unitPrice=Number(changeUnitPrice),vat=Number(changeVat),days=changeDays===""?null:Number(changeDays);
  if(changeTitle.trim().length<3||changeReason.trim().length<5||changeItemName.trim().length<2||!changeUnit.trim()){
   setError("Unesi naziv, razlog i barem jednu potpunu stavku dodatnih radova.");return;
  }
  if(!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(unitPrice)||unitPrice<0||![0,5,13,25].includes(vat)){
   setError("Provjeri količinu, jediničnu cijenu i PDV.");return;
  }
  if(days!==null&&(!Number.isInteger(days)||days<0||days>3650)){setError("Dodatno trajanje mora biti cijeli broj od 0 do 3650 dana.");return;}
  const total=Math.round(quantity*unitPrice*(1+vat/100)*100)/100;
  if(total<=0||total>100000000){setError("Ukupna cijena dodatnih radova mora biti veća od 0 €.");return;}
  setChangeBusy(true);
  try{
   const db=createClient();
   const {data,error}=await db.rpc("submit_project_change_order",{p_project_id:id,p_title:changeTitle.trim(),p_reason:changeReason.trim(),p_additional_days:days,p_items:[{name:changeItemName.trim(),quantity,unit:changeUnit.trim(),unit_price_eur:unitPrice,vat_rate_percent:vat}]});
   if(error)throw error;
   setChangeTitle("");setChangeReason("");setChangeItemName("");setChangeQuantity("1");setChangeUnit("kom");setChangeUnitPrice("");setChangeVat("25");setChangeDays("");
   setSuccess("Prijedlog dodatnih radova poslan je klijentu. Izvorna ponuda ostaje nepromijenjena.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu poslati prijedlog dodatnih radova.");}
  finally{setChangeBusy(false);}
 }
 async function decideChangeOrder(changeOrderId:string,decision:"accepted"|"rejected"){
  const item=changeOrders.find(row=>row.id===changeOrderId);
  if(!client||!item||item.status!=="pending")return;
  const action=decision==="accepted"?"prihvatiti":"odbiti";
  if(!window.confirm("Želiš li "+action+" dodatne radove: "+item.title+" za "+formatEUR(Number(item.total_delta_eur))+"? "+(decision==="accepted"?"Ova se promjena bilježi odvojeno od izvorne ponude.":"Izvođač će dobiti tvoju odluku.")))return;
  setChangeBusy(true);setError("");setSuccess("");
  try{
   const db=createClient();
   const {error}=await db.rpc("decide_project_change_order",{p_change_order_id:changeOrderId,p_decision:decision,p_note:changeDecisionNote.trim()||null});
   if(error)throw error;
   setChangeDecisionNote("");setSuccess(decision==="accepted"?"Dodatni radovi su odobreni i evidentirani odvojeno.":"Dodatni radovi su odbijeni.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti odluku o dodatnim radovima.");}
  finally{setChangeBusy(false);}
 }
 async function submitActualOutcome(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  if(!actualStartDate||!actualEndDate){setError("Unesi stvarni datum početka i završetka radova.");return;}
  if(actualEndDate<actualStartDate){setError("Stvarni završetak ne može biti prije početka.");return;}
  const finalTotal=Number(actualFinalTotal);
  if(!Number.isFinite(finalTotal)||finalTotal<=0||finalTotal>100000000){setError("Unesi valjan konačni trošak veći od 0 €.");return;}
  setActualOutcomeBusy(true);
  try{
   const db=createClient();
   const {data,error}=await db.from("project_actual_outcomes").insert({
    project_id:id,
    actual_start_date:actualStartDate,
    actual_end_date:actualEndDate,
    final_total_eur:Number(finalTotal.toFixed(2)),
    include_in_benchmarks:actualShareConsent,
    consented_at:actualShareConsent?new Date().toISOString():null,
    consent_version:actualShareConsent?"2026-12-25-v1":null
   }).select("*").single();
   if(error)throw error;
   setActualOutcome(data);
   setSuccess(actualShareConsent?"Hvala! Stvarni trošak i trajanje spremljeni su, a anonimizirani podatak čeka uključivanje u statistiku nakon dovoljnog broja projekata.":"Stvarni trošak i trajanje spremljeni su privatno za ovaj projekt.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti stvarne podatke projekta.");}
  finally{setActualOutcomeBusy(false);}
 }
 async function markProjectCompleted(){
  setError("");setSuccess("");
  if(!completionConfirmed){setError("Prije potvrde označi da si pregledao/la radove i da su dogovoreni radovi dovršeni.");return;}
  if(tasks.some(task=>!task.is_completed)){setError("Projekt još ima nezavršene zadatke. Potvrdi ih nakon pregleda ili ukloni one koji nisu dio dogovorenih radova.");return;}
  try{const db=createClient();const {error}=await db.rpc("complete_project",{p_project_id:id});if(error)throw error;setSuccess("Završetak projekta je potvrđen. Sada možeš ostaviti recenziju za izvođača.");setCompletionConfirmed(false);await load();}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu označiti projekt dovršenim.");}
 }
 async function submitReview(e:React.FormEvent){
  e.preventDefault();setReviewBusy(true);setError("");setSuccess("");
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijavi se za ocjenu.");
   const accepted=quotes.find(q=>q.status==="accepted");if(!accepted)throw new Error("Za ovaj projekt nema prihvaćene ponude.");
   const {error}=await db.from("contractor_reviews").insert({project_id:id,client_id:user.id,contractor_id:accepted.contractor_id,rating:Number(reviewRating),comment:reviewComment.trim()||null});
   if(error)throw error;setSuccess("Hvala! Tvoja recenzija je objavljena.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti recenziju.");}
  finally{setReviewBusy(false);}
 }
 async function addTask(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  if(project?.status==="completed"){setError("Završen projekt više ne može mijenjati plan zadataka.");return;}
  const weight=Number(taskWeight);
  if(taskTitle.trim().length<2){setError("Naziv zadatka mora imati barem 2 znaka.");return;}
  if(!Number.isFinite(weight)||weight<=0||weight>1000){setError("Težina zadatka mora biti između 0 i 1000.");return;}
  setTaskBusy(true);
  try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   if(taskStart&&taskEnd&&taskEnd<taskStart)throw new Error("Završetak ne može biti prije početka.");
   const cost=Number(taskCost);if(!Number.isFinite(cost)||cost<0||cost>100000000)throw new Error("Unesi valjanu procjenu troška.");
   const {error}=await db.from("project_tasks").insert({project_id:id,created_by:user.id,phase:taskPhase,title:taskTitle.trim(),weight:Number(weight.toFixed(2)),planned_start:taskStart||null,planned_end:taskEnd||null,estimated_cost_eur:Number(cost.toFixed(2))});
   if(error)throw error;setTaskTitle("");setTaskWeight("1");setTaskStart("");setTaskEnd("");setTaskCost("0");setSuccess("Zadatak je dodan u plan projekta.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri dodavanju zadatka.");}finally{setTaskBusy(false);}
 }
 async function requestTaskCompletion(taskId:string){
  setError("");setSuccess("");setTaskBusy(true);
  try{const db=createClient();const {error}=await db.rpc("request_project_task_completion",{p_task_id:taskId});if(error)throw error;setSuccess("Zatražio/la si potvrdu završetka. Klijent treba pregledati zadatak.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu prijaviti dovršetak zadatka.");}
  finally{setTaskBusy(false);}
 }
 async function reviewTaskCompletion(taskId:string,approve:boolean){
  setError("");setSuccess("");setTaskBusy(true);
  try{const db=createClient();const {error}=await db.rpc("review_project_task_completion",{p_task_id:taskId,p_approve:approve});if(error)throw error;setSuccess(approve?"Zadatak je potvrđen kao dovršen.":"Zadatak je vraćen izvođaču na doradu.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti odluku o zadatku.");}
  finally{setTaskBusy(false);}
 }
 async function removeTask(taskId:string){
  setError("");setSuccess("");
  try{const db=createClient();const {error}=await db.from("project_tasks").delete().eq("id",taskId);if(error)throw error;setSuccess("Zadatak je uklonjen.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Greška pri brisanju zadatka.");}
 }
 async function addExpense(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  const amount=Number(expenseAmount);
  if(!expenseTitle.trim()||expenseTitle.trim().length<2) {setError("Unesi naziv troška.");return;}
  if(!Number.isFinite(amount)||amount<=0||amount>100000000){setError("Unesi valjan iznos veći od 0 €.");return;}
  const parsedExpenseDate=new Date(expenseDate+"T12:00:00");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)||Number.isNaN(parsedExpenseDate.getTime())||parsedExpenseDate.toISOString().slice(0,10)!==expenseDate){setError("Unesi valjan datum troška.");return;}
  if(expenseVendor.trim().length>120||expenseNotes.trim().length>1000){setError("Provjeri duljinu podataka o dobavljaču i napomeni.");return;}
  if(receiptFile&&(!["application/pdf","image/jpeg","image/png","image/webp","image/heic"].includes(receiptFile.type)||receiptFile.size>10*1024*1024)){setError("Račun mora biti PDF ili slika (JPG, PNG, WEBP, HEIC) do 10 MB.");return;}
  setExpenseBusy(true);
  let uploadedReceipt:string|null=null;
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   if(receiptFile){
    const safeName=receiptFile.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");
    uploadedReceipt=id+"/receipts/"+crypto.randomUUID()+"-"+safeName;
    const {error:uploadError}=await db.storage.from("project-photos").upload(uploadedReceipt,receiptFile,{contentType:receiptFile.type,upsert:false});
    if(uploadError)throw uploadError;
   }
   const {error}=await db.from("project_expenses").insert({project_id:id,created_by:user.id,category:expenseCategory,title:expenseTitle.trim(),vendor:expenseVendor.trim()||null,amount_eur:Number(amount.toFixed(2)),expense_date:expenseDate,notes:expenseNotes.trim()||null,receipt_path:uploadedReceipt});
   if(error)throw error;
   setExpenseTitle("");setExpenseVendor("");setExpenseAmount("");setExpenseNotes("");setReceiptFile(null);
   const receiptPicker=document.getElementById("expense-receipt-input") as HTMLInputElement|null;if(receiptPicker)receiptPicker.value="";
   setSuccess("Trošak i račun su spremljeni.");await load();
  }catch(e){
   if(uploadedReceipt){const db=createClient();await db.storage.from("project-photos").remove([uploadedReceipt]);}
   setError(e instanceof Error?e.message:"Greška pri spremanju troška.");
  }
  finally{setExpenseBusy(false);}
 }
 async function deleteExpense(expenseId:string){
  setError("");setSuccess("");
  try{
   const db=createClient();
   const expense=expenses.find(item=>item.id===expenseId);
   const {error}=await db.from("project_expenses").delete().eq("id",expenseId);
   if(error)throw error;
   let receiptWarning=false;
   if(expense?.receipt_path){
    const {error:storageError}=await db.storage.from("project-photos").remove([expense.receipt_path]);
    receiptWarning=!!storageError;
   }
   setSuccess(receiptWarning?"Trošak je obrisan, ali privitak računa nije uspio biti uklonjen.":"Trošak i priloženi račun su obrisani.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri brisanju troška.");}
 }
 function exportExpenseReport(){
  const popup=window.open("","_blank");
  if(!popup){setError("Preglednik je blokirao izvještaj. Dopusti skočne prozore za ovu stranicu i pokušaj ponovno.");return;}
  const esc=(value:unknown)=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char] as string));
  const categoryNames:Record<string,string>={materijal:"Materijal",radovi:"Radovi",oprema:"Oprema",prijevoz:"Prijevoz",ostalo:"Ostalo"};
  const totalExpenses=expenses.reduce((sum,item)=>sum+Number(item.amount_eur||0),0);
  const categoryTotals=Object.entries(expenses.reduce((totals,item)=>({...totals,[item.category]:(totals[item.category]||0)+Number(item.amount_eur||0)}),{} as Record<string,number>));
  const rows=expenses.map(item=>`<tr><td>${esc(new Date(item.expense_date+"T12:00:00").toLocaleDateString("hr-HR"))}</td><td>${esc(categoryNames[item.category]||item.category)}</td><td><strong>${esc(item.title)}</strong>${item.notes?`<br><small>${esc(item.notes)}</small>`:""}</td><td>${esc(item.vendor||"—")}</td><td class="amount">${esc(formatEUR(Number(item.amount_eur)))}</td><td>${item.receipt_url?`<a href="${esc(item.receipt_url)}" target="_blank">Otvori račun</a>`:"—"}</td></tr>`).join("");
  const generated=new Date().toLocaleString("hr-HR");
  popup.document.open();
  popup.document.write(`<!doctype html><html lang="hr"><head><meta charset="utf-8"><title>Izvještaj troškova — ${esc(project.title)}</title><style>
   *{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#202522;margin:32px;line-height:1.45}h1{font-size:25px;margin:0 0 6px}h2{font-size:17px;margin:24px 0 8px}.muted{color:#66716b}.meta{margin:0 0 24px}.summary{display:flex;gap:12px;margin:18px 0}.card{border:1px solid #dce2dd;border-radius:10px;padding:14px;flex:1}.big{font-size:21px;font-weight:700;margin-top:5px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #e1e5e2;padding:10px 8px;text-align:left;vertical-align:top}th{background:#f3f5f3;font-size:12px}.amount{text-align:right;white-space:nowrap;font-weight:700}a{color:#246b50}.footer{margin-top:30px;font-size:11px;color:#77817b}@media print{body{margin:12mm}.no-print{display:none}.card{break-inside:avoid}tr{break-inside:avoid}a{color:#202522;text-decoration:none}}@page{size:A4;margin:12mm}
  </style></head><body><h1>RENOVA DOM — Izvještaj troškova</h1><p class="meta muted">${esc(project.title)} · ${esc(project.city||"")} · Izrađeno: ${esc(generated)}</p>
  <div class="summary"><div class="card"><div class="muted">Ukupno evidentirano</div><div class="big">${esc(formatEUR(totalExpenses))}</div></div><div class="card"><div class="muted">Početni budžet</div><div class="big">${project.budget_eur?esc(formatEUR(Number(project.budget_eur))):"Nije zadan"}</div></div><div class="card"><div class="muted">Preostali budžet</div><div class="big">${project.budget_eur?esc(formatEUR(Math.max(0,Number(project.budget_eur)-totalExpenses))):"—"}</div></div></div>
  <h2>Pregled po kategorijama</h2><table><thead><tr><th>Kategorija</th><th class="amount">Ukupno</th></tr></thead><tbody>${categoryTotals.map(([category,amount])=>`<tr><td>${esc(categoryNames[category]||category)}</td><td class="amount">${esc(formatEUR(amount))}</td></tr>`).join("")||'<tr><td colspan="2">Nema evidentiranih troškova.</td></tr>'}</tbody></table>
  <h2>Pojedinačni troškovi</h2><table><thead><tr><th>Datum</th><th>Kategorija</th><th>Opis</th><th>Dobavljač</th><th class="amount">Iznos</th><th>Račun</th></tr></thead><tbody>${rows||'<tr><td colspan="6">Nema evidentiranih troškova.</td></tr>'}</tbody></table>
  <p class="footer">Izvještaj je generiran iz podataka evidentiranih u RENOVA DOM-u. Priloženi računi otvaraju se putem privatnih poveznica koje su vremenski ograničene.</p><div class="no-print" style="margin-top:24px"><button onclick="window.print()">Ispis / Spremi kao PDF</button></div><script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`);
  popup.document.close();
 }
 async function postMessage(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  if(!msg.trim()&&!chatFile){setError("Napiši poruku ili dodaj privitak.");return;}
  setChatBusy(true);const db=createClient();let uploadedPath:string|null=null;
  try{
   const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   if(chatFile){
    const allowed=["image/jpeg","image/png","image/webp","image/heic","application/pdf","text/plain","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
    if(!allowed.includes(chatFile.type))throw new Error("Podržani su JPG, PNG, WEBP, HEIC, PDF, TXT, DOCX i XLSX.");
    if(chatFile.size>15*1024*1024)throw new Error("Privitak može imati najviše 15 MB.");
    const safeName=chatFile.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-100)||"privitak";
    uploadedPath=id+"/"+user.id+"/"+crypto.randomUUID()+"-"+safeName;
    const {error:uploadError}=await db.storage.from("project-chat").upload(uploadedPath,chatFile,{contentType:chatFile.type,upsert:false});
    if(uploadError)throw uploadError;
   }
   const {error}=await db.from("project_messages").insert({
    project_id:id,sender_id:user.id,body:msg.trim(),
    attachment_path:uploadedPath,attachment_name:chatFile?.name||null,
    attachment_mime_type:chatFile?.type||null,attachment_size_bytes:chatFile?.size||null
   });
   if(error)throw error;
   setMsg("");setChatFile(null);
   const picker=document.getElementById("project-chat-file") as HTMLInputElement|null;if(picker)picker.value="";
   await load();
  }catch(e){
   if(uploadedPath)await db.storage.from("project-chat").remove([uploadedPath]);
   setError(e instanceof Error?e.message:"Greška pri slanju poruke.");
  }finally{setChatBusy(false);}
 }
 async function submitScheduleChange(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");setScheduleBusy(true);
  try{
   const db=createClient();
   const {data,error}=await db.rpc("submit_project_schedule_change",{p_project_id:id,p_task_id:scheduleTaskId,p_proposed_start:scheduleProposalStart,p_proposed_end:scheduleProposalEnd,p_reason:scheduleReason.trim()});
   if(error)throw error;
   setScheduleTaskId("");setScheduleProposalStart("");setScheduleProposalEnd("");setScheduleReason("");
   setSuccess("Prijedlog novog termina poslan je klijentu. Dogovoreni rok se ne mijenja dok ga klijent ne prihvati.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu poslati prijedlog promjene termina.");}
  finally{setScheduleBusy(false);}
 }
 async function decideScheduleChange(requestId:string,decision:"accepted"|"rejected"){
  setError("");setSuccess("");setScheduleBusy(true);
  try{
   const db=createClient();
   const {error}=await db.rpc("decide_project_schedule_change",{p_request_id:requestId,p_decision:decision,p_note:scheduleDecisionNote.trim()||null});
   if(error)throw error;
   setScheduleDecisionNote("");
   setSuccess(decision==="accepted"?"Novi termin je prihvaćen i raspored faze je ažuriran.":"Prijedlog termina je odbijen; postojeći rok ostaje na snazi.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti odluku o terminu.");}
  finally{setScheduleBusy(false);}
 }
 async function postUpdate(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");setUploading(true);
  const db=createClient();const uploaded:string[]=[];
  try{
   const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   if(files.length>4)throw new Error("U jednoj objavi možeš dodati najviše 4 fotografije.");
   for(const file of files){
    if(!["image/jpeg","image/png","image/webp","image/heic"].includes(file.type))throw new Error("Podržani su JPG, PNG, WEBP i HEIC formati.");
    if(file.size>10*1024*1024)throw new Error("Svaka fotografija mora biti manja od 10 MB.");
    const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");
    const path=id+"/"+crypto.randomUUID()+"-"+safeName;
    const {error}=await db.storage.from("project-photos").upload(path,file,{contentType:file.type,upsert:false});
    if(error)throw error;uploaded.push(path);
   }
   const {error}=await db.from("project_updates").insert({project_id:id,author_id:user.id,title:note.trim(),body:note.trim(),photo_paths:uploaded});
   if(error)throw error;
   setNote("");setFiles([]);const picker=document.getElementById("project-photo-input") as HTMLInputElement|null;if(picker)picker.value="";
   setSuccess("Ažuriranje projekta je objavljeno.");await load();
  }catch(e){
   if(uploaded.length)await db.storage.from("project-photos").remove(uploaded);
   setError(e instanceof Error?e.message:"Greška pri objavi ažuriranja.");
  }finally{setUploading(false);}
 }
 if(!project)return <main className="page"><div className="wrap"><Link href="/dashboard">← Moje renovacije</Link><p>{error||"Učitavam projekt…"}</p></div></main>;
 const client=profile?.role==="client";
 const ownQuote=quotes.find(q=>q.contractor_id===profile?.id);
 const acceptedQuote=quotes.find(q=>q.status==="accepted");
 const projectStatusLabel=({open:"Otvoren za ponude",quoted:"Ponuda prihvaćena",in_progress:"Radovi u tijeku",completed:"Dovršen",cancelled:"Otkazan"} as Record<string,string>)[project.status]||"Status projekta";
 const comparableQuotes=quotes.filter(q=>q.status==="sent"||q.status==="accepted");
 const sortedQuotes=[...comparableQuotes].sort((a,b)=>Number(a.total_eur)-Number(b.total_eur));
 const lowestQuote=sortedQuotes[0];
 const averageQuote=comparableQuotes.length?comparableQuotes.reduce((sum,q)=>sum+Number(q.total_eur),0)/comparableQuotes.length:0;
 const plannedCosts=tasks.reduce((sum,task)=>sum+Number(task.estimated_cost_eur||0),0);
 const actualTaskCosts=tasks.reduce((sum,task)=>sum+Number(task.actual_cost_eur||0),0);
 const tasksWithActualCosts=tasks.filter(task=>task.actual_cost_eur!==null&&task.actual_cost_eur!==undefined).length;
 const recordedExpenseTotal=expenses.reduce((sum,item)=>sum+Number(item.amount_eur||0),0);
 const budgetDifference=project.budget_eur==null?null:Number(project.budget_eur)-recordedExpenseTotal;
 const openTasks=tasks.filter(task=>!task.is_completed);
 const openTasksWithEstimate=openTasks.filter(task=>Number(task.estimated_cost_eur||0)>0);
 const missingOpenTaskEstimates=openTasks.length-openTasksWithEstimate.length;
 const remainingTaskEstimate=openTasksWithEstimate.reduce((sum,task)=>sum+Number(task.estimated_cost_eur||0),0);
 const phaseActualTotal=tasks.reduce((sum,task)=>sum+Number(task.actual_cost_eur||0),0);
 const forecastBaseSpend=recordedExpenseTotal>0?recordedExpenseTotal:phaseActualTotal;
 const projectedFinalCost=forecastBaseSpend+remainingTaskEstimate;
 const forecastCoverage=openTasks.length?openTasksWithEstimate.length/openTasks.length:1;
 const forecastCostAvailable=expenses.length>0||tasksWithActualCosts>0||openTasksWithEstimate.length>0;
 const todayDate=new Date();todayDate.setHours(0,0,0,0);
 const parseDateOnly=(value:string)=>{const date=new Date(value+"T12:00:00");date.setHours(0,0,0,0);return date;};
 const scheduledTasks=tasks.filter(task=>task.planned_start||task.planned_end).sort((a,b)=>(a.planned_start||a.planned_end||"").localeCompare(b.planned_start||b.planned_end||""));
 const unscheduledOpenTasks=openTasks.filter(task=>!task.planned_start&&!task.planned_end);
 const upcomingTasks=openTasks.filter(task=>task.planned_start&&parseDateOnly(task.planned_start)>=todayDate&&parseDateOnly(task.planned_start)<=new Date(todayDate.getTime()+7*86400000));
 const scheduleStartValues=scheduledTasks.map(task=>task.planned_start||task.planned_end!).filter(Boolean).sort();
 const scheduleEndValues=scheduledTasks.map(task=>task.planned_end||task.planned_start!).filter(Boolean).sort();
 const scheduleStart=scheduleStartValues[0]||null;
 const scheduleEnd=scheduleEndValues.at(-1)||null;
 const scheduleSpanDays=scheduleStart&&scheduleEnd?Math.max(1,Math.round((parseDateOnly(scheduleEnd).getTime()-parseDateOnly(scheduleStart).getTime())/86400000)+1):1;
 const todayScheduleOffset=scheduleStart?Math.round((todayDate.getTime()-parseDateOnly(scheduleStart).getTime())/86400000):0;
 const todaySchedulePercent=Math.max(0,Math.min(100,todayScheduleOffset/scheduleSpanDays*100));
 const scheduleTaskPosition=(task:ProjectTask)=>{
  const start=task.planned_start||task.planned_end!;
  const end=task.planned_end||task.planned_start!;
  const offset=Math.max(0,Math.round((parseDateOnly(start).getTime()-parseDateOnly(scheduleStart||start).getTime())/86400000));
  const duration=Math.max(1,Math.round((parseDateOnly(end).getTime()-parseDateOnly(start).getTime())/86400000)+1);
  return {left:Math.min(100,offset/scheduleSpanDays*100),width:Math.max(2,Math.min(100-offset/scheduleSpanDays*100,duration/scheduleSpanDays*100))};
 };
 const overdueOpenTasks=openTasks.filter(task=>task.planned_end&&parseDateOnly(task.planned_end)<todayDate);
 const maxOverdueDays=overdueOpenTasks.reduce((max,task)=>Math.max(max,Math.ceil((todayDate.getTime()-parseDateOnly(task.planned_end!).getTime())/86400000)),0);
 const remainingPlannedEnds=openTasks.map(task=>task.planned_end).filter(Boolean) as string[];
 const latestPlannedEnd=remainingPlannedEnds.sort().at(-1)||null;
 const projectedCompletionDate=latestPlannedEnd?new Date(parseDateOnly(latestPlannedEnd).getTime()+maxOverdueDays*86400000):null;
 const daysUntilProjectedCompletion=projectedCompletionDate?Math.ceil((projectedCompletionDate.getTime()-todayDate.getTime())/86400000):null;
 const budgetForecastVariance=project.budget_eur!=null&&forecastCostAvailable?projectedFinalCost-Number(project.budget_eur):null;
 const estimateForecastVariance=projectEstimate?.estimated_cost_max_eur!=null&&forecastCostAvailable?projectedFinalCost-Number(projectEstimate.estimated_cost_max_eur):null;
 const isProjectActive=["quoted","in_progress"].includes(project.status);
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">← Moje renovacije</Link></nav>
  <header className="pagehead"><div className="eyebrow">{project.city} · {project.property_type}</div><h1>{project.title}</h1><p className="muted">{project.area_m2} m² · {projectStatusLabel} · {project.progress_percent}% dovršeno</p><div className="progress"><span style={{width:project.progress_percent+"%"}}/></div></header>
  {error&&<div className="notice error" style={{marginBottom:14}}>{error}</div>}{success&&<div className="notice" style={{marginBottom:14}}>{success}</div>}
  <section className="section"><div className="panel" style={{border:"1px solid #dfe8d8",background:"#fbfcf8"}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:14,flexWrap:"wrap"}}><div><div className="eyebrow">RENOVA AI · PLAN TROŠKOVA I TRAJANJA</div><h2 style={{fontFamily:"Manrope",margin:"8px 0"}}>Procjena renovacije po fazama</h2><p className="muted" style={{margin:0}}>Plan se sprema uz projekt. Uspoređujemo procijenjene iznose i rokove sa stvarnim rezultatima koje uneseš tijekom radova.</p></div>{client&&project.status!=="completed"&&!projectEstimate&&<button type="button" disabled={planBusy} onClick={generateAiPlan}>{planBusy?"AI izrađuje plan…":"Izradi AI plan"}</button>}</div>
   {projectEstimate?<><div className="grid2" style={{marginTop:16}}><div className="panel"><small className="muted">Procijenjeni trošak</small><h2 style={{margin:"6px 0"}}>{projectEstimate.estimated_cost_min_eur!==null&&projectEstimate.estimated_cost_max_eur!==null?formatEUR(Number(projectEstimate.estimated_cost_min_eur))+" – "+formatEUR(Number(projectEstimate.estimated_cost_max_eur)):"Nije moguće izračunati cijeli iznos"}</h2><small className="muted">Cijene se računaju samo iz pronađenih benchmark zapisa.</small></div><div className="panel"><small className="muted">Procijenjeno trajanje</small><h2 style={{margin:"6px 0"}}>{projectEstimate.estimated_calendar_days_min??"—"}–{projectEstimate.estimated_calendar_days_max??"—"} kalendarskih dana</h2><small className="muted">{projectEstimate.estimated_work_days_min??"—"}–{projectEstimate.estimated_work_days_max??"—"} radnih dana · {projectEstimate.confidence==="medium"?"srednja":"niska"} pouzdanost</small></div></div>
    <div style={{display:"grid",gap:12,marginTop:16}}>{projectEstimate.phases.map((phase:any,index:number)=><article className="panel" key={phase.title+"-"+index}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><span className="eyebrow">FAZA {index+1}</span><h3 style={{fontFamily:"Manrope",margin:"5px 0"}}>{phase.title}</h3></div><strong>{phase.estimated_cost_min_eur!==null&&phase.estimated_cost_max_eur!==null?formatEUR(Number(phase.estimated_cost_min_eur))+" – "+formatEUR(Number(phase.estimated_cost_max_eur)):"Cijena nije dostupna"}</strong></div><p className="muted">{phase.work_days_min}–{phase.work_days_max} radnih dana{phase.waiting_days_max>0?" + "+phase.waiting_days_min+"–"+phase.waiting_days_max+" dana tehnoloških pauza":""}</p><div className="list">{(phase.tasks||[]).map((task:any,taskIndex:number)=><div className="item" key={task.title+"-"+taskIndex}><div style={{minWidth:0}}><strong>{task.title}</strong><p className="muted" style={{margin:"4px 0"}}>{task.category} · {task.quantity} {task.unit} · {task.work_days_min}–{task.work_days_max} radnih dana</p><small className="muted">{task.price_basis==="local_benchmark"?"Lokalni cjenovni podaci":task.price_basis==="national_reference"?"Nacionalna referenca":"Nema odgovarajuće cijene"} · Trajanje: {task.duration_source==="completed_project_samples"?"stvarni završeni projekti ("+task.duration_sample_count+" uzoraka)":task.duration_source==="planning_guide"?"planski normativ":"AI orijentacija"}</small>{task.actual_phase_reference&&<p className="muted" style={{margin:"5px 0 0"}}>Povijesni prijavljeni trošak: {formatEUR(Number(task.actual_phase_reference.cost_per_unit_p25))}–{formatEUR(Number(task.actual_phase_reference.cost_per_unit_p75))}/{task.unit} · {task.actual_phase_reference.sample_count} projekata. PDV i opseg mogu se razlikovati; nije uključen u trenutačnu procjenu.</p>}</div><strong>{task.estimated_cost_min_eur!==null&&task.estimated_cost_max_eur!==null?formatEUR(Number(task.estimated_cost_min_eur))+" – "+formatEUR(Number(task.estimated_cost_max_eur)):"—"}</strong></div>)}</div></article>)}</div>
    <div className="panel" style={{marginTop:14}}><strong>Što je uključeno i što nedostaje</strong><p className="muted">Pretpostavke: {(projectEstimate.assumptions||[]).join(" · ")||"Nisu navedene."}</p><p className="muted">Isključenja: {(projectEstimate.exclusions||[]).join(" · ")||"Nisu navedena."}</p><p className="muted">Izvori cijena: {projectEstimate.price_sources?.length||0} zapisa. Generirano: {new Date(projectEstimate.generated_at).toLocaleString("hr-HR")}.</p>{projectEstimate.price_sources?.length>0&&<div className="list" style={{marginTop:10}}>{projectEstimate.price_sources.map((source:any)=><div className="item" key={source.id}><div style={{minWidth:0}}><strong>{source.item_name} · {source.region}</strong><p className="muted" style={{margin:"4px 0"}}>{source.source_name} · {source.observed_on} · {source.confidence} · {source.sample_count} uzoraka</p><small className="muted">{source.scope||"Opseg cijene nije dodatno specificiran."}</small></div>{source.source_url&&<a href={source.source_url} target="_blank" rel="noreferrer">Izvor ↗</a>}</div>)}</div>}<small className="muted">AI predlaže opseg i faze. Troškovni izračun radi RENOVA prema spremljenim cjenicima; nepoznate stavke nisu nagađane. Procjena nije ponuda ni ugovoreni rok.</small></div>
   </>:<div className="notice" style={{marginTop:14}}>{client?"Za ovaj projekt još nema spremljene AI procjene. Izradi plan kako bi dobio faze, troškovne raspone i okvirno trajanje.":"Klijent još nije izradio AI procjenu za ovaj projekt."}</div>}
  </div></section>
  <section className="section"><div className="sectionhead"><div><h2>Napredak projekta</h2><p className="muted">Postotak se automatski računa prema težini dovršenih zadataka.</p></div><strong style={{fontSize:28}}>{project.progress_percent||0}%</strong></div>
   <div className="progress" style={{height:12,marginBottom:16}}><span style={{width:(project.progress_percent||0)+"%"}}/></div>
   <div className="panel" style={{marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{tasks.filter(t=>t.is_completed).length} od {tasks.length} zadataka dovršeno</strong><span className="muted">{tasks.reduce((sum,t)=>sum+Number(t.weight),0)>0?Math.round(tasks.filter(t=>t.is_completed).reduce((sum,t)=>sum+Number(t.weight),0)/tasks.reduce((sum,t)=>sum+Number(t.weight),0)*100):0}% po težini</span></div></div>
   <div className="panel schedule-calendar" style={{marginBottom:16}}>
    <div className="sectionhead" style={{marginBottom:12}}><div><h3>Rokovi i kalendar radova</h3><p className="muted">Pregled planiranih faza, kašnjenja i sljedećih obaveza na jednom mjestu.</p></div><span className="schedule-live">AŽURNO</span></div>
    <div className="schedule-stats">
     <div><strong>{overdueOpenTasks.length}</strong><span>Kasni</span></div>
     <div><strong>{upcomingTasks.length}</strong><span>Počinje u 7 dana</span></div>
     <div><strong>{unscheduledOpenTasks.length}</strong><span>Bez termina</span></div>
    </div>
    {scheduledTasks.length===0?<p className="schedule-empty">Još nema unesenih datuma. Dodaj planirani početak i završetak svakoj fazi kako bi se prikazala na vremenskoj crti.</p>:<>
     <div className="schedule-range"><span>{new Date(scheduleStart+"T12:00:00").toLocaleDateString("hr-HR",{day:"2-digit",month:"short",year:"numeric"})}</span><span>{new Date(scheduleEnd+"T12:00:00").toLocaleDateString("hr-HR",{day:"2-digit",month:"short",year:"numeric"})}</span></div>
     <div className="schedule-timeline">
      {scheduledTasks.map(task=>{const position=scheduleTaskPosition(task);const late=!task.is_completed&&!!task.planned_end&&parseDateOnly(task.planned_end)<todayDate;return <div className="schedule-line" key={task.id}>
       <div className="schedule-line-label"><strong>{task.title}</strong><small>{task.phase} · {task.planned_start?new Date(task.planned_start+"T12:00:00").toLocaleDateString("hr-HR"):"Početak nije određen"} – {task.planned_end?new Date(task.planned_end+"T12:00:00").toLocaleDateString("hr-HR"):"Završetak nije određen"}</small></div>
       <div className="schedule-track"><span className={"schedule-bar"+(task.is_completed?" is-complete":late?" is-late":"")} style={{left:position.left+"%",width:position.width+"%"}}/></div>
       <span className={"schedule-state"+(task.is_completed?" is-complete":late?" is-late":"")}>{task.is_completed?"Gotovo":late?"Kasni":"Planirano"}</span>
      </div>})}
     </div>
     {scheduleStart&&scheduleEnd&&todayDate.getTime()>=parseDateOnly(scheduleStart).getTime()&&todayDate.getTime()<=parseDateOnly(scheduleEnd).getTime()&&<div className="schedule-today-note">Danas je unutar prikazanog plana radova.</div>}
    </>}
    {upcomingTasks.length>0&&<div className="schedule-next"><strong>Sljedeće na redu</strong>{upcomingTasks.slice(0,3).map(task=><div key={task.id}><span>{task.title}</span><small>{new Date(task.planned_start!+"T12:00:00").toLocaleDateString("hr-HR",{day:"2-digit",month:"long"})}</small></div>)}</div>}
   </div>
   {tasks.length===0&&<p className="muted">Još nema zadataka. Dodajte faze i radove kako bi se napredak počeo računati.</p>}
   <div className="list">{tasks.map(task=><div className="item task-row" key={task.id}><div className="task-main" style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0}}><div><strong style={{textDecoration:task.is_completed?"line-through":"none"}}>{task.title}</strong><p className="muted">{task.phase} · težina {Number(task.weight)} · {Number(task.estimated_cost_eur||0)>0?"procjena "+formatEUR(Number(task.estimated_cost_eur)):"trošak nije procijenjen"}</p><small className="muted">{task.planned_start?new Date(task.planned_start+"T12:00:00").toLocaleDateString("hr-HR"):"Bez početka"} – {task.planned_end?new Date(task.planned_end+"T12:00:00").toLocaleDateString("hr-HR"):"Bez završetka"}</small>{client&&project.status!=="completed"&&<div className="grid2" style={{marginTop:10}}><div className="field"><label>Stvarni početak</label><input type="date" value={task.actual_start||""} onChange={e=>setTasks(current=>current.map(t=>t.id===task.id?{...t,actual_start:e.target.value||null}:t))}/></div><div className="field"><label>Stvarni završetak</label><input type="date" value={task.actual_end||""} min={task.actual_start||undefined} onChange={e=>setTasks(current=>current.map(t=>t.id===task.id?{...t,actual_end:e.target.value||null}:t))}/></div><div className="field"><label>Stvarni trošak faze (€)</label><input type="number" min="0" max="100000000" step="0.01" value={task.actual_cost_eur??""} onChange={e=>setTasks(current=>current.map(t=>t.id===task.id?{...t,actual_cost_eur:e.target.value===""?null:Number(e.target.value)}:t))}/></div><div className="field"><label>Napomena</label><input maxLength={500} value={task.actual_notes||""} onChange={e=>setTasks(current=>current.map(t=>t.id===task.id?{...t,actual_notes:e.target.value}:t))}/></div><button type="button" disabled={taskBusy} onClick={()=>saveTaskActuals(task)}>Spremi stvarne podatke</button></div>}</div></div><div className="task-actions">{task.is_completed?<span className="pill">Dovršeno · potvrđeno</span>:task.completion_requested_at?<><span className="pill">Čeka potvrdu klijenta</span>{client&&<><button type="button" disabled={taskBusy} onClick={()=>reviewTaskCompletion(task.id,true)}>Potvrdi</button><button type="button" className="light" disabled={taskBusy} onClick={()=>reviewTaskCompletion(task.id,false)}>Vrati na doradu</button></>}</>:<><span className="pill">U tijeku</span>{profile?.role==="contractor"&&isProjectMember&&acceptedQuote?.contractor_id===profile.id&&<button type="button" disabled={taskBusy} onClick={()=>requestTaskCompletion(task.id)}>Prijavi dovršetak</button>}</>}{client&&project.status!=="completed"&&<button type="button" className="light" onClick={()=>removeTask(task.id)}>Ukloni</button>}</div></div>)}</div>
   {client&&project.status!=="completed"&&<form className="form panel" onSubmit={addTask} style={{marginTop:16}}><h3>Dodaj zadatak</h3><div className="field"><label>Naziv radova / zadatka</label><input required minLength={2} maxLength={160} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="Npr. Postavljanje keramike u kupaonici"/></div><div className="grid2"><div className="field"><label>Faza</label><select value={taskPhase} onChange={e=>setTaskPhase(e.target.value)}><option>Priprema</option><option>Rušenje</option><option>Instalacije</option><option>Građevinski radovi</option><option>Podovi i keramika</option><option>Stolarija</option><option>Bojanje i završni radovi</option><option>Namještaj i oprema</option><option>Ostalo</option></select></div><div className="field"><label>Težina zadatka</label><input type="number" min="0.1" max="1000" step="0.1" value={taskWeight} onChange={e=>setTaskWeight(e.target.value)}/><small className="muted">Veća težina znači veći utjecaj na ukupni postotak.</small></div></div><div className="grid2"><div className="field"><label>Planirani početak</label><input type="date" value={taskStart} onChange={e=>setTaskStart(e.target.value)}/></div><div className="field"><label>Planirani završetak</label><input type="date" value={taskEnd} onChange={e=>setTaskEnd(e.target.value)}/></div></div><div className="field"><label>Procjena troška (€)</label><input type="number" min="0" max="100000000" step="0.01" value={taskCost} onChange={e=>setTaskCost(e.target.value)}/></div><button type="submit" disabled={taskBusy}>{taskBusy?"Dodajem…":"Dodaj zadatak"}</button></form>}
  </section>
<section className="section"><div className="panel" style={{border:"1px solid #e6d9c4",background:"#fffdf8"}}>
   <div className="eyebrow">RENOVA · PRAĆENJE ODSTUPANJA</div><h2 style={{fontFamily:"Manrope",margin:"8px 0"}}>Predviđanje konačnog troška i roka</h2>
   <p className="muted" style={{marginTop:0}}>Prognoza se osvježava iz evidentiranih troškova, procjena preostalih zadataka i planiranih datuma. Ne mijenja dogovorenu ponudu ni rok.</p>
   <div className="grid2">
    <div className="panel"><small className="muted">Predviđeni konačni trošak</small><strong style={{display:"block",fontSize:22,marginTop:6}}>{forecastCostAvailable?formatEUR(projectedFinalCost):"Nema dovoljno podataka"}</strong><small className="muted">Dosad evidentirano {formatEUR(forecastBaseSpend)} + preostali procijenjeni radovi {formatEUR(remainingTaskEstimate)}</small></div>
    <div className="panel"><small className="muted">Predviđeni završetak</small><strong style={{display:"block",fontSize:22,marginTop:6}}>{projectedCompletionDate?projectedCompletionDate.toLocaleDateString("hr-HR"):"Nema dovoljno planiranih datuma"}</strong><small className="muted">{daysUntilProjectedCompletion!==null?(daysUntilProjectedCompletion>=0?"još "+daysUntilProjectedCompletion+" dana":"rok je prošao prije "+Math.abs(daysUntilProjectedCompletion)+" dana"):"Unesi planirane završetke zadataka."}</small></div>
   </div>
   {isProjectActive&&<div style={{display:"grid",gap:9,marginTop:14}}>
    {budgetForecastVariance!==null&&budgetForecastVariance>0&&<div className="notice error"><strong>Rizik prekoračenja budžeta: {formatEUR(budgetForecastVariance)}.</strong> Predviđeni završni trošak je iznad početnog budžeta za {((budgetForecastVariance/Math.max(1,Number(project.budget_eur)))*100).toLocaleString("hr-HR",{maximumFractionDigits:1})}%.</div>}
    {estimateForecastVariance!==null&&estimateForecastVariance>0&&<div className="notice"><strong>Rizik prekoračenja AI procjene: {formatEUR(estimateForecastVariance)}.</strong> Trenutačna prognoza prelazi gornju granicu početne procjene.</div>}
    {overdueOpenTasks.length>0&&<div className="notice error"><strong>Kašnjenje: {overdueOpenTasks.length} nezavršenih zadataka kasni.</strong> Najveće evidentirano kašnjenje je {maxOverdueDays} dana. Provjeri novi redoslijed i dogovor s izvođačem.</div>}
    {overdueOpenTasks.length===0&&openTasks.length>0&&<div className="notice">Nema zadataka kojima je planirani završetak već prošao.</div>}
    {forecastCostAvailable&&missingOpenTaskEstimates>0&&<div className="notice">Troškovna prognoza je djelomična: {missingOpenTaskEstimates} preostalih zadataka nema procjenu troška. Dodaj procjenu prije donošenja zaključka.</div>}
    {tasks.length===0&&<div className="notice">Dodaj faze i planirane datume kako bi RENOVA mogla računati odstupanja.</div>}
   </div>}
   <div className="grid2" style={{marginTop:14}}><div><small className="muted">Odstupanje prema budžetu</small><strong style={{display:"block",fontSize:18}}>{budgetForecastVariance===null?"—":(budgetForecastVariance>0?"+":"")+formatEUR(budgetForecastVariance)}</strong></div><div><small className="muted">Pokrivenost preostalih troškova</small><strong style={{display:"block",fontSize:18}}>{openTasks.length?Math.round(forecastCoverage*100)+"%":"Nema preostalih zadataka"}</strong></div></div>
   <small className="muted">Prognoza troška koristi evidentirane izdatke (ili unesene stvarne troškove faza ako nema izdataka) i procjene preostalih zadataka. Ako troškovi nisu uneseni ili dio radova nema procjenu, rezultat može biti nepotpun. Rok je orijentacijski i temelji se na trenutačnim planiranim datumima te evidentiranom kašnjenju; ne uključuje automatski nove dozvole, isporuke ni promjene opsega.</small>
  </div></section>
<div className="panel" style={{marginBottom:16}}><h3>Kontrola procjene i stvarnih troškova</h3><div className="grid2"><div><small className="muted">AI procjena</small><strong style={{display:"block",fontSize:20}}>{projectEstimate?.estimated_cost_min_eur!==null&&projectEstimate?.estimated_cost_min_eur!==undefined&&projectEstimate?.estimated_cost_max_eur!==null&&projectEstimate?.estimated_cost_max_eur!==undefined?formatEUR(Number(projectEstimate.estimated_cost_min_eur))+" – "+formatEUR(Number(projectEstimate.estimated_cost_max_eur)):"Nema potpunog raspona"}</strong></div><div><small className="muted">Stvarni trošak evidentiran po fazama</small><strong style={{display:"block",fontSize:20}}>{tasksWithActualCosts?formatEUR(actualTaskCosts):"Još nije evidentiran"}</strong><small className="muted">{tasksWithActualCosts} od {tasks.length} zadataka s unesenim stvarnim troškom</small></div></div>{project.budget_eur&&projectEstimate?.estimated_cost_max_eur!==null&&projectEstimate?.estimated_cost_max_eur!==undefined&&<p className="muted">Procijenjeni gornji raspon u odnosu na budžet: {formatEUR(Number(project.budget_eur)-Number(projectEstimate.estimated_cost_max_eur))}.</p>}<p className="muted">Stvarni troškovi po fazama su prijavljeni podaci klijenta. Računi i troškovi projekta ostaju zasebna evidencija.</p></div>
  <div className="panel"><h2>Opis projekta</h2><p>{project.description||"Nema dodatnog opisa."}</p><p className="muted">Budžet: {project.budget_eur?Number(project.budget_eur).toLocaleString("hr-HR")+" €":"Nije naveden"}</p></div>
  {acceptedQuote&&<ProjectPaymentPlan projectId={id} quote={acceptedQuote} isClient={client} userId={profile.id}/> }
  {client?<section className="section"><h2>Usporedba ponuda</h2>
   {comparableQuotes.length>0&&<div className="grid2" style={{marginBottom:16}}>
    <div className="panel"><small className="muted">Najpovoljnija ponuda</small><h2 style={{margin:"8px 0"}}>{Number(lowestQuote?.total_eur||0).toLocaleString("hr-HR")} €</h2><strong>{lowestQuote?.company_name}</strong></div>
    <div className="panel"><small className="muted">Prosjek pristiglih ponuda</small><h2 style={{margin:"8px 0"}}>{averageQuote.toLocaleString("hr-HR",{maximumFractionDigits:2})} €</h2><span className="muted">{comparableQuotes.length} {comparableQuotes.length===1?"ponuda":comparableQuotes.length<5?"ponude":"ponuda"} za usporedbu</span></div>
   </div>}
   <div className="list">{[...quotes].sort((a,b)=>Number(a.total_eur)-Number(b.total_eur)).map(q=>{
     const itemsForQuote=quoteLineItems.filter(item=>item.quote_id===q.id);
     const itemizedTotal=itemsForQuote.reduce((sum,item)=>sum+Number(item.line_total_eur||0),0);
     const difference=Math.abs(itemizedTotal-Number(q.total_eur||0));
     const categoryTotals=itemsForQuote.reduce((groups,item)=>{
      const category=({radovi:"Radovi",materijal:"Materijal",oprema:"Oprema",prijevoz:"Prijevoz",ostalo:"Ostalo"} as Record<string,string>)[item.category]||"Ostalo";
      groups[category]=(groups[category]||0)+Number(item.line_total_eur||0);
      return groups;
     },{} as Record<string,number>);
     return <div className="item" key={q.id}>
      <div style={{flex:1,minWidth:0}}>
       <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}><h3>{q.company_name||"Izvođač"}</h3><span className="pill">{q.status==="sent"?"Na čekanju":q.status==="accepted"?"Prihvaćena":q.status==="rejected"?"Odbijena":q.status}</span></div>
       <strong style={{fontSize:22}}>{formatEUR(Number(q.total_eur))}</strong><small className="muted" style={{display:"block"}}>Ukupno s PDV-om</small>
       {q.description&&<p className="muted" style={{whiteSpace:"pre-wrap"}}>{q.description}</p>}
       {itemsForQuote.length>0?<div className="panel" style={{margin:"12px 0",padding:12}}>
        <strong>Razrada ponude · {itemsForQuote.length} {itemsForQuote.length===1?"stavka":itemsForQuote.length<5?"stavke":"stavki"}</strong>
        <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>{Object.entries(categoryTotals).map(([category,amount])=><span className="pill" key={category}>{category}: {formatEUR(amount)}</span>)}</div>
        {itemsForQuote.map(item=><div key={item.id} style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"flex-start",borderBottom:"1px solid var(--border,#e5e7eb)",padding:"8px 0"}}><span style={{minWidth:0}}>{item.name} · {Number(item.quantity)} {item.unit} × {formatEUR(Number(item.unit_price_eur))}<small className="muted" style={{display:"block"}}>PDV {Number(item.vat_rate_percent)}% · {item.price_includes_vat?"uključen u cijenu":"obračunat dodatno"}</small></span><strong style={{whiteSpace:"nowrap"}}>{formatEUR(Number(item.line_total_eur))}</strong></div>)}
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginTop:8}}><span className="muted">Zbroj razrađenih stavki</span><strong>{formatEUR(itemizedTotal)}</strong></div>
        {difference>0.02&&<p className="notice error" style={{marginTop:8}}>Pažnja: zbroj stavki razlikuje se od ukupne cijene ponude za {formatEUR(difference)}. Zatraži pojašnjenje prije prihvaćanja.</p>}
       </div>:<p className="notice" style={{margin:"12px 0"}}>Ponuda nema strukturiranu razradu stavki. Ukupan iznos je prikazan, ali opseg radova i materijala nije moguće detaljno usporediti.</p>}
       <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",marginTop:10}}><button type="button" className="light" onClick={()=>exportQuotePdf(q)}>Ispiši / Spremi kao PDF</button>{q.id===lowestQuote?.id&&<span className="pill">Najniža aktivna ponuda</span>}</div>
      </div>
      {q.status==="sent"&&project.status!=="quoted"&&project.status!=="in_progress"&&project.status!=="completed"&&project.status!=="cancelled"&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" disabled={quoteDecisionBusy} onClick={()=>decide(q.id,"accepted")}>{quoteDecisionBusy?"Spremam…":"Prihvati ponudu"}</button><button type="button" className="light" disabled={quoteDecisionBusy} onClick={()=>decide(q.id,"rejected")}>Odbij ponudu</button></div>}
     </div>;
    })}{quotes.length===0&&<p className="muted">Još nema pristiglih ponuda.</p>}</div>
    <ExternalQuotePanel projectId={id} clientId={profile.id} budgetEur={project.budget_eur==null?null:Number(project.budget_eur)} city={project.city||""}/>
    <p className="muted" style={{fontSize:12,marginTop:12}}>Usporedba prikazuje cijene i opise koje su poslali izvođači. Prije prihvaćanja provjeri opseg radova, materijale i rokove.</p>
  </section>:profile?.role==="contractor"&&project.status==="open"&&!ownQuote&&<div className="panel" style={{marginTop:24}}>
   <h2>Sastavi ponudu</h2>
   <p className="muted">Unesi radove, količine, jedinične cijene i uvjete ponude. Ukupni iznos izračunava se automatski iz tvojih stavki.</p>
   <form className="form" onSubmit={offer}>
    <div className="field"><label>Stavke radova i materijala</label>
     <div style={{display:"grid",gap:10}}>
      {items.map((item,index)=><div key={item.key} className="panel" style={{padding:12}}>
       <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:8}}><strong>Stavka {index+1}</strong>{items.length>1&&<button type="button" className="light" onClick={()=>setItems(current=>current.filter(row=>row.key!==item.key))}>Ukloni</button>}</div>
       <div className="field"><label>Naziv rada / materijala</label><input required maxLength={70} value={item.name} placeholder="Npr. Postavljanje keramičkih pločica" onChange={e=>updateItem(item.key,"name",e.target.value)}/></div>
       <div className="grid2">
        <div className="field"><label>Količina</label><input required type="number" min="0.01" step="0.01" value={item.quantity} onChange={e=>updateItem(item.key,"quantity",e.target.value)}/></div>
        <div className="field"><label>Jedinica</label><input required maxLength={8} value={item.unit} placeholder="m², kom, sat…" onChange={e=>updateItem(item.key,"unit",e.target.value)}/></div>
       </div>
       <div className="grid2"><div className="field"><label>Vrsta stavke</label><select value={item.category} onChange={e=>updateItem(item.key,"category",e.target.value)}><option value="radovi">Rad</option><option value="materijal">Materijal</option><option value="oprema">Oprema</option><option value="prijevoz">Prijevoz</option><option value="ostalo">Ostalo</option></select></div><div className="field"><label>Stopa PDV-a</label><select value={item.vatRate} onChange={e=>updateItem(item.key,"vatRate",e.target.value)}><option value="25">25%</option><option value="13">13%</option><option value="5">5%</option><option value="0">0%</option></select></div></div>
       <div className="field"><label>Cijena po jedinici (€)</label><input required type="number" min="0" step="0.01" value={item.unitPrice} placeholder="0,00" onChange={e=>updateItem(item.key,"unitPrice",e.target.value)}/></div>
       <label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked={item.priceIncludesVat} onChange={e=>setItems(current=>current.map(row=>row.key===item.key?{...row,priceIncludesVat:e.target.checked}:row))}/> Cijena uključuje PDV</label>
       <small className="muted">Iznos stavke s PDV-om: {formatEUR(pricedItems.find(row=>row.key===item.key)?.gross||0)} · {item.category==="radovi"?"Rad":item.category==="materijal"?"Materijal":item.category} · PDV {item.vatRate}% {item.priceIncludesVat?"uključen u cijenu":"dodaje se na cijenu"}</small>
      </div>)}
     </div>
     <button type="button" className="light" disabled={items.length>=12} onClick={()=>{if(items.length<12)setItems(current=>[...current,newItem()]);}}>+ Dodaj stavku (do 12)</button>
    </div>
    <div className="panel"><small className="muted">Obračun ponude</small><div style={{display:"grid",gap:6,marginTop:8}}><div style={{display:"flex",justifyContent:"space-between",gap:12}}><span>Neto iznos</span><strong>{formatEUR(totalNet)}</strong></div><div style={{display:"flex",justifyContent:"space-between",gap:12}}><span>PDV ukupno</span><strong>{formatEUR(totalVat)}</strong></div><div style={{display:"flex",justifyContent:"space-between",gap:12,borderTop:"1px solid var(--border,#ddd)",paddingTop:8}}><strong>Ukupno s PDV-om</strong><strong>{formatEUR(total)}</strong></div></div><small className="muted">Za svaku stavku PDV se računa prema odabranoj stopi i tome je li unesena jedinična cijena već uključivala PDV. Ukupan iznos je iznos za plaćanje.</small></div>
    <div className="field"><label>Opis ponude</label><textarea rows={8} maxLength={1200} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Opiši opseg radova, rok izvođenja, jamstvo, način plaćanja i druge važne uvjete."/><small className="muted">{description.length}/1200 znakova</small></div>
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          <button type="submit" disabled={quoteBusy||validItems.length!==items.length||total<=0}>{quoteBusy?"Šaljem ponudu…":"Pošalji ponudu klijentu · "+formatEUR(total)}</button>
    </div>
       </form>
  </div>}
  {profile?.role==="contractor"&&quotes.filter(q=>q.contractor_id===profile.id).length>0&&<section className="section"><h2>Moja ponuda za ovaj projekt</h2><div className="list">{quotes.filter(q=>q.contractor_id===profile.id).map(q=><div className="item" key={q.id}><div style={{minWidth:0}}><strong>{formatEUR(Number(q.total_eur))}</strong><p className="muted">{q.status==="sent"?"Čeka odgovor klijenta":q.status==="accepted"?"Klijent je prihvatio ponudu":q.status==="rejected"?"Klijent je odabrao drugu ponudu":q.status}</p></div><button type="button" className="light" onClick={()=>exportQuotePdf(q)}>Ispiši / Spremi kao PDF</button></div>)}</div>{ownQuote?.status==="sent"&&<p className="notice" role="status">Ponuda je već poslana. Ne možeš poslati drugu ponudu za isti projekt; pričekaj odgovor klijenta.</p>}</section>}
  {client&&<section className="section"><h2>Troškovi projekta</h2>
   <div style={{display:"flex",justifyContent:"flex-end",marginBottom:12}}><button type="button" className="light" onClick={exportExpenseReport}>Izvezi izvještaj / Spremi kao PDF</button></div>
   <div className="grid2" style={{marginBottom:16}}>
    <div className="panel"><small className="muted">Ukupno evidentirano</small><h2 style={{margin:"8px 0"}}>{formatEUR(recordedExpenseTotal)}</h2><small className="muted">{expenses.length} {expenses.length===1?"trošak":expenses.length<5?"troška":"troškova"}</small></div>
    <div className="panel"><small className="muted">{budgetDifference!==null&&budgetDifference<0?"Prekoračenje budžeta":"Preostalo od budžeta"}</small><h2 style={{margin:"8px 0",color:budgetDifference!==null&&budgetDifference<0?"#9a4b20":"inherit"}}>{budgetDifference===null?"—":formatEUR(Math.abs(budgetDifference))}</h2><small className="muted">{budgetDifference===null?"Budžet nije zadan":budgetDifference<0?"Evidentirani troškovi premašuju početni budžet":"U odnosu na početni budžet projekta"}</small></div>
   </div>
   <div className="panel"><h3>Dodaj trošak</h3><p className="muted">Evidentiraj materijal, radove, opremu i ostale izdatke. Troškove vide članovi projekta.</p>
    <form className="form" onSubmit={addExpense}>
     <div className="grid2">
      <div className="field"><label>Kategorija</label><select value={expenseCategory} onChange={e=>setExpenseCategory(e.target.value)}><option value="materijal">Materijal</option><option value="radovi">Radovi</option><option value="oprema">Oprema</option><option value="prijevoz">Prijevoz</option><option value="ostalo">Ostalo</option></select></div>
      <div className="field"><label>Datum</label><input required type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)}/></div>
     </div>
     <div className="field"><label>Naziv troška</label><input required minLength={2} maxLength={120} value={expenseTitle} onChange={e=>setExpenseTitle(e.target.value)} placeholder="Npr. Keramičke pločice"/></div>
     <div className="grid2">
      <div className="field"><label>Iznos (€)</label><input required type="number" min="0.01" max="100000000" step="0.01" value={expenseAmount} onChange={e=>setExpenseAmount(e.target.value)} placeholder="0,00"/></div>
      <div className="field"><label>Trgovina / izvođač (opcionalno)</label><input maxLength={120} value={expenseVendor} onChange={e=>setExpenseVendor(e.target.value)} placeholder="Naziv dobavljača"/></div>
     </div>
     <div className="field"><label>Račun / potvrda (opcionalno)</label><input id="expense-receipt-input" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" onChange={e=>setReceiptFile(e.target.files?.[0]||null)}/><small className="muted">{receiptFile?receiptFile.name:"PDF ili slika, najviše 10 MB"}</small></div>
     <div className="field"><label>Napomena (opcionalno)</label><textarea rows={2} maxLength={1000} value={expenseNotes} onChange={e=>setExpenseNotes(e.target.value)} placeholder="Detalji, račun ili dogovor…"/></div>
     <button disabled={expenseBusy}>{expenseBusy?"Spremam…":"Spremi trošak"}</button>
    </form>
   </div>
   <div className="list" style={{marginTop:16}}>{expenses.map(item=><article className="item" key={item.id}>
    <div style={{flex:1}}><strong>{item.title}</strong><p className="muted" style={{margin:"4px 0"}}>{({materijal:"Materijal",radovi:"Radovi",oprema:"Oprema",prijevoz:"Prijevoz",ostalo:"Ostalo"} as Record<string,string>)[item.category]||item.category} · {new Date(item.expense_date+"T12:00:00").toLocaleDateString("hr-HR")}{item.vendor?" · "+item.vendor:""}</p>{item.notes&&<p className="muted">{item.notes}</p>}{item.receipt_url&&<p><a href={item.receipt_url} target="_blank" rel="noreferrer">Otvori priloženi račun ↗</a></p>}<strong>{formatEUR(Number(item.amount_eur))}</strong></div>
    {item.created_by===profile?.id&&<button type="button" className="light" onClick={()=>deleteExpense(item.id)}>Obriši</button>}
   </article>)}{expenses.length===0&&<p className="muted">Još nema evidentiranih troškova.</p>}</div>
  </section>}
  <section className="section"><h2>Napredak projekta</h2>{client&&<div className="panel"><form className="form" onSubmit={postUpdate}>
   <div className="field"><label>Što je novo na projektu?</label><input required maxLength={120} value={note} onChange={e=>setNote(e.target.value)} placeholder="Npr. Završeni su pripremni radovi"/></div>
   <div className="field"><label>Fotografije s gradilišta (do 4, max 10 MB po fotografiji)</label><input id="project-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small className="muted">{files.length?files.map(f=>f.name).join(" · "):"JPG, PNG, WEBP ili HEIC"}</small></div>
   <button disabled={uploading}>{uploading?"Objavljujem…":"Objavi ažuriranje"}</button>
  </form></div>}
  <div className="list" style={{marginTop:16}}>{updates.map(u=><article className="panel" key={u.id}><strong>{u.title}</strong>{u.body&&<p>{u.body}</p>}<small className="muted">{new Date(u.created_at).toLocaleString("hr-HR")}</small>{(u.photo_paths||[]).length>0&&<div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))"}}>{photos.filter(photo=>(u.photo_paths||[]).includes(photo.path)).map(photo=><a href={photo.url} target="_blank" rel="noreferrer" key={photo.path}><img src={photo.url} alt={"Fotografija projekta: "+u.title} style={{width:"100%",height:180,objectFit:"cover",borderRadius:12}}/></a>)}</div>}</article>)}</div>
{(client||profile?.role==="contractor"&&quotes.some(q=>q.contractor_id===profile.id&&q.status==="accepted"))&&<div className="panel" style={{marginTop:16}}><h3>Usporedi prije i poslije</h3><p className="muted">Odaberi dvije fotografije iz galerije za usporedbu promjene prostora.</p><div className="grid2"><div className="field"><label>Prije</label><select value={beforePhoto} onChange={e=>setBeforePhoto(e.target.value)}><option value="">Odaberi fotografiju</option>{photos.map(photo=><option key={photo.path} value={photo.path}>{photo.title} · {new Date(photo.created_at).toLocaleDateString("hr-HR")}</option>)}</select></div><div className="field"><label>Poslije</label><select value={afterPhoto} onChange={e=>setAfterPhoto(e.target.value)}><option value="">Odaberi fotografiju</option>{photos.map(photo=><option key={photo.path} value={photo.path}>{photo.title} · {new Date(photo.created_at).toLocaleDateString("hr-HR")}</option>)}</select></div></div>{beforePhoto&&afterPhoto&&<div className="grid2"><div><strong>Prije</strong><img src={photos.find(p=>p.path===beforePhoto)?.url} alt="Prije renovacije" style={{width:"100%",height:260,objectFit:"cover",borderRadius:12,marginTop:8}}/></div><div><strong>Poslije</strong><img src={photos.find(p=>p.path===afterPhoto)?.url} alt="Poslije renovacije" style={{width:"100%",height:260,objectFit:"cover",borderRadius:12,marginTop:8}}/></div></div>}</div>}
    {photos.length>0&&<div className="section"><h2>Fotografije projekta</h2><p className="muted">Fotografije su dostupne članovima ovog projekta.</p><div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))"}}>{photos.map(photo=><a href={photo.url} target="_blank" rel="noreferrer" key={photo.path}><img src={photo.url} alt={"Fotografija projekta: "+photo.title} style={{width:"100%",height:190,objectFit:"cover",borderRadius:14}}/><small className="muted">{photo.title}</small></a>)}</div></div>}
  </section>
  {profile?.role==="contractor"&&project.status==="open"&&!ownQuote&&<section className="section"><div className="panel"><h2>Zainteresiran sam za ovaj posao</h2><p className="muted">Pošalji klijentu iskaz interesa i predloži kada možeš početi. Klijent vidi podatke projekta i odlučuje želi li nastaviti s tobom. Ovo nije prihvaćena ponuda niti ti daje pravo mijenjati projekt.</p><form className="form" onSubmit={expressInterest}><div className="grid2"><div className="field"><label>Mogući početak rada</label><input type="date" min={new Date().getFullYear()+"-"+String(new Date().getMonth()+1).padStart(2,"0")+"-"+String(new Date().getDate()).padStart(2,"0")} value={interestStart} onChange={e=>setInterestStart(e.target.value)}/></div><div className="field"><label>Procijenjeni završetak</label><input type="date" min={interestStart||new Date().getFullYear()+"-"+String(new Date().getMonth()+1).padStart(2,"0")+"-"+String(new Date().getDate()).padStart(2,"0")} value={interestEnd} onChange={e=>setInterestEnd(e.target.value)}/></div></div><div className="field"><label>Poruka klijentu</label><textarea rows={3} maxLength={1500} value={interestMessage} onChange={e=>setInterestMessage(e.target.value)} placeholder="Npr. Zainteresirani smo za izvođenje radova. Možemo doći na izmjeru…"/></div><button disabled={interestBusy}>{interestBusy?"Šaljem…":"Pošalji iskaz interesa"}</button></form></div></section>}
  {client&&interests.length>0&&<section className="section"><h2>Izvođači zainteresirani za projekt</h2><div className="list">{interests.map(item=><article className="panel" key={item.id}><strong>{item.company_name}</strong><p className="muted">{item.proposed_start_date?"Predloženi početak: "+new Date(item.proposed_start_date+"T12:00:00").toLocaleDateString("hr-HR"):"Početak nije predložen"}{item.proposed_end_date?" · Završetak: "+new Date(item.proposed_end_date+"T12:00:00").toLocaleDateString("hr-HR"):""}</p>{item.message&&<p style={{whiteSpace:"pre-wrap"}}>{item.message}</p>}{item.status==="pending"?<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button disabled={interestBusy} onClick={()=>decideInterest(item.id,"accepted")}>Prihvati interes</button><button className="light" disabled={interestBusy} onClick={()=>decideInterest(item.id,"declined")}>Odbij</button></div>:<span className="pill">{item.status==="accepted"?"Prihvaćen interes":"Odbijen interes"}</span>}</article>)}</div></section>}
  {client&&quotes.length>0&&<section className="section"><h2>Usporedba ponuda izvođača</h2><p className="muted">Usporedi ukupne iznose ponuda poslanih kroz RENOVU. Najniža cijena nije automatski najbolja — provjeri opseg, stavke, materijale, PDV, rokove i jamstvo.</p><div className="panel" style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr><th style={{textAlign:"left",padding:10}}>Izvođač</th><th style={{textAlign:"right",padding:10}}>Ukupno</th><th style={{textAlign:"left",padding:10}}>Status</th><th style={{textAlign:"left",padding:10}}>Detalji</th></tr></thead><tbody>{quotes.map(q=><tr key={q.id}><td style={{padding:10,borderTop:"1px solid var(--border,#ddd)"}}>{q.company_name}</td><td style={{padding:10,textAlign:"right",borderTop:"1px solid var(--border,#ddd)"}}><strong>{formatEUR(Number(q.total_eur))}</strong></td><td style={{padding:10,borderTop:"1px solid var(--border,#ddd)"}}>{q.status==="sent"?"Na čekanju":q.status==="accepted"?"Prihvaćena":q.status==="rejected"?"Odbijena":q.status}</td><td style={{padding:10,borderTop:"1px solid var(--border,#ddd)"}}>{q.description?.slice(0,180)||"Bez opisa"}</td></tr>)}</tbody></table></div></section>}
  {acceptedQuote&&project.status!=="completed"&&project.status!=="cancelled"&&<section className="section"><h2>Dodatni radovi i promjene opsega</h2>
   <div className="panel"><p className="muted">Dodatni radovi nisu dio izvorne ponude. Izvođač mora navesti razlog, stavku, cijenu i mogući utjecaj na rok. Ništa se ne dodaje automatski: klijent mora izričito odobriti prijedlog.</p>
    {changeOrders.length>0&&<div className="list" style={{marginBottom:16}}>{changeOrders.map(item=><article className="item" key={item.id} style={{alignItems:"flex-start"}}><div style={{flex:1,minWidth:0}}><strong>{item.title}</strong><p className="muted" style={{whiteSpace:"pre-wrap"}}>{item.reason}</p><p>{item.items.map(line=>line.name+" · "+line.quantity+" "+line.unit+" × "+formatEUR(Number(line.unit_price_eur))+" + PDV "+line.vat_rate_percent+"%").join(" | ")}</p><strong>{formatEUR(Number(item.total_delta_eur))}</strong>{item.additional_days!==null&&<p className="muted">Predloženo produljenje: {item.additional_days} dana</p>}{item.decision_note&&<p className="muted">Napomena klijenta: {item.decision_note}</p>}<small className="muted">{new Date(item.created_at).toLocaleString("hr-HR")} · {item.status==="pending"?"Čeka odluku klijenta":item.status==="accepted"?"Odobreno":"Odbijeno"}</small></div>
     {client&&item.status==="pending"&&<div style={{display:"grid",gap:8,minWidth:150}}><input aria-label="Napomena uz odluku" maxLength={1000} value={changeDecisionNote} onChange={e=>setChangeDecisionNote(e.target.value)} placeholder="Napomena (opcionalno)"/><button type="button" disabled={changeBusy} onClick={()=>decideChangeOrder(item.id,"accepted")}>Odobri dodatne radove</button><button type="button" className="light" disabled={changeBusy} onClick={()=>decideChangeOrder(item.id,"rejected")}>Odbij</button></div>}</article>)}</div>}
    {profile?.role==="contractor"&&acceptedQuote.contractor_id===profile.id&&<form className="form" onSubmit={submitChangeOrder}><h3>Predloži dodatni rad</h3><div className="field"><label>Naziv promjene</label><input required minLength={3} maxLength={120} value={changeTitle} onChange={e=>setChangeTitle(e.target.value)} placeholder="Npr. Zamjena oštećene instalacije"/></div><div className="field"><label>Zašto je dodatni rad potreban?</label><textarea required minLength={5} maxLength={1500} rows={3} value={changeReason} onChange={e=>setChangeReason(e.target.value)} placeholder="Opiši što je otkriveno i zašto nije bilo uključeno u početnu ponudu."/></div><div className="grid2"><div className="field"><label>Stavka</label><input required minLength={2} maxLength={120} value={changeItemName} onChange={e=>setChangeItemName(e.target.value)} placeholder="Npr. Zamjena cijevi"/></div><div className="field"><label>Jedinica</label><input required maxLength={16} value={changeUnit} onChange={e=>setChangeUnit(e.target.value)}/></div></div><div className="grid2"><div className="field"><label>Količina</label><input required type="number" min="0.01" step="0.01" value={changeQuantity} onChange={e=>setChangeQuantity(e.target.value)}/></div><div className="field"><label>Cijena po jedinici (€ bez PDV-a)</label><input required type="number" min="0" step="0.01" value={changeUnitPrice} onChange={e=>setChangeUnitPrice(e.target.value)}/></div></div><div className="grid2"><div className="field"><label>PDV</label><select value={changeVat} onChange={e=>setChangeVat(e.target.value)}><option value="25">25%</option><option value="13">13%</option><option value="5">5%</option><option value="0">0%</option></select></div><div className="field"><label>Predloženo dodatno trajanje (dani)</label><input type="number" min="0" max="3650" step="1" value={changeDays} onChange={e=>setChangeDays(e.target.value)} placeholder="Nije navedeno"/></div></div><p className="muted">Ukupno s PDV-om: <strong>{formatEUR(Math.round(Number(changeQuantity||0)*Number(changeUnitPrice||0)*(1+Number(changeVat)/100)*100)/100)}</strong></p><button disabled={changeBusy}>{changeBusy?"Šaljem…":"Pošalji klijentu na odobrenje"}</button></form>}
    {client&&changeOrders.length===0&&<p className="muted">Još nema prijedloga dodatnih radova.</p>}
   </div>
  </section>}
  {client&&quotes.some(q=>q.status==="accepted")&&<section className="section"><h2>Završetak posla i recenzija</h2><div className="panel">
   {project.status!=="completed"?<><p className="muted">Samo klijent koji je prihvatio ponudu može potvrditi završetak. Nakon potvrde recenzija će biti označena kao potvrđena RENOVA recenzija i povezana s vrstom radova i gradom projekta.</p>{tasks.some(task=>!task.is_completed)&&<p className="notice">Projekt još ima {tasks.filter(task=>!task.is_completed).length} nezavršenih zadataka. Potvrdi ih nakon pregleda ili ukloni one koji nisu dio dogovorenih radova prije završetka projekta.</p>}<label style={{display:"flex",alignItems:"flex-start",gap:10,margin:"14px 0",lineHeight:1.5}}><input type="checkbox" checked={completionConfirmed} onChange={e=>setCompletionConfirmed(e.target.checked)} style={{width:18,height:18,marginTop:2,flexShrink:0}}/><span>Pregledao/la sam izvedene radove i potvrđujem da su dogovoreni radovi završeni.</span></label><button type="button" disabled={!completionConfirmed||tasks.some(task=>!task.is_completed)} onClick={markProjectCompleted}>Potvrdi završetak projekta</button></>:review?<><strong>Hvala na recenziji!</strong><p className="muted">Tvoja ocjena: {"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</p>{review.comment&&<p>{review.comment}</p>}</>:<form className="form" onSubmit={submitReview}><p>Kako si zadovoljan/na izvedenim radovima?</p><div className="field"><label>Ocjena</label><select value={reviewRating} onChange={e=>setReviewRating(e.target.value)}><option value="5">5 – Odlično</option><option value="4">4 – Vrlo dobro</option><option value="3">3 – Dobro</option><option value="2">2 – Loše</option><option value="1">1 – Vrlo loše</option></select></div><div className="field"><label>Recenzija (neobavezno)</label><textarea maxLength={1500} rows={4} value={reviewComment} onChange={e=>setReviewComment(e.target.value)} placeholder="Opiši iskustvo s izvođačem…"/></div><button disabled={reviewBusy}>{reviewBusy?"Objavljujem…":"Objavi recenziju"}</button></form>}
  </div></section>}
  {client&&project.status==="completed"&&acceptedQuote&&<section className="section"><h2>Stvarni trošak i trajanje renovacije</h2><div className="panel">
   {!actualOutcomeAvailable?<><strong>Bilježenje stvarnih rezultata uskoro</strong><p className="muted">Ovaj modul čeka aktivaciju nove baze podataka. Trenutačno možeš koristiti projekt i recenziju bez promjena.</p></>:actualOutcome?<><p className="muted">Podatak je unio klijent nakon potvrde završetka projekta. Iznosi i datumi su prijavljeni podaci, nisu neovisno revidirani.</p><div className="grid2"><div><small className="muted">Konačni trošak</small><h3>{formatEUR(Number(actualOutcome.final_total_eur))}</h3></div><div><small className="muted">Trajanje radova</small><h3>{Math.max(1,Math.round((new Date(actualOutcome.actual_end_date+"T12:00:00").getTime()-new Date(actualOutcome.actual_start_date+"T12:00:00").getTime())/86400000)+1)} dana</h3></div><div><small className="muted">Prihvaćena ponuda</small><strong>{formatEUR(Number(actualOutcome.accepted_quote_total_eur))}</strong></div><div><small className="muted">Razlika prema ponudi</small><strong style={{color:Number(actualOutcome.final_total_eur)>Number(actualOutcome.accepted_quote_total_eur)?"#9a4b20":"#28734a"}}>{((Number(actualOutcome.final_total_eur)/Number(actualOutcome.accepted_quote_total_eur)-1)*100).toLocaleString("hr-HR",{maximumFractionDigits:1})}%</strong></div></div><p className="muted" style={{marginTop:12}}>{actualOutcome.include_in_benchmarks?"Dobrovoljno si pristao/la na uključivanje u anonimizirane statistike. Podatak će se koristiti tek kad se skupi najmanje pet projekata u usporedivoj skupini.":"Podatak je spremljen samo za tvoj projekt i ne ulazi u javne statistike."}</p></>:<><p className="muted">Pomogni RENOVI naučiti koliko renovacije stvarno koštaju i traju. Unesi stvarne datume radova i konačni trošak nakon svih dodatnih radova. Podaci se čuvaju privatno za ovaj projekt, osim ako zasebno ne pristaneš na anonimiziranu statistiku.</p><form className="form" onSubmit={submitActualOutcome}><div className="grid2"><div className="field"><label>Stvarni početak radova</label><input type="date" required value={actualStartDate} onChange={e=>setActualStartDate(e.target.value)}/></div><div className="field"><label>Stvarni završetak radova</label><input type="date" required min={actualStartDate||undefined} value={actualEndDate} onChange={e=>setActualEndDate(e.target.value)}/></div></div><div className="field"><label>Konačni ukupni trošak (€)</label><input type="number" required min="0.01" max="100000000" step="0.01" value={actualFinalTotal} onChange={e=>setActualFinalTotal(e.target.value)} placeholder="Uključi radove, materijal i dodatne troškove"/><small className="muted">Unesi konačni iznos koji si stvarno platio/la, uključujući PDV i dodatne radove.</small></div><label style={{display:"flex",alignItems:"flex-start",gap:10,lineHeight:1.5,fontWeight:500}}><input type="checkbox" checked={actualShareConsent} onChange={e=>setActualShareConsent(e.target.checked)} style={{width:18,height:18,marginTop:2,flexShrink:0}}/><span>Dobrovoljno pristajem da RENOVA ove podatke koristi u anonimiziranim statistikama troška i trajanja po gradu, vrsti nekretnine i kvadraturi. Javni prikaz nastaje tek iz skupine od najmanje pet projekata. Ne objavljuju se moje ime, adresa ni pojedinačni projekt.</span></label><button type="submit" disabled={actualOutcomeBusy}>{actualOutcomeBusy?"Spremam…":"Spremi stvarne rezultate projekta"}</button></form></>}
  </div></section>}
  <section className="section"><div className="sectionhead"><div><h2>Dogovor oko rokova</h2><p className="muted">Izvođač predlaže, klijent potvrđuje. Postojeći raspored ostaje na snazi dok klijent ne prihvati promjenu.</p></div></div>
   {!scheduleFeatureAvailable?<div className="notice">Dogovaranje promjene rokova bit će dostupno nakon aktivacije nadogradnje baze. Razgovor i postojeći raspored ostaju dostupni.</div>:<div className="panel">
    {scheduleChanges.length===0&&<p className="muted">Još nema prijedloga promjene termina.</p>}
    <div className="list">{scheduleChanges.map(request=>{const task=tasks.find(item=>item.id===request.task_id);return <article className="item" key={request.id} style={{alignItems:"flex-start"}}><div style={{width:"100%",minWidth:0}}>
     <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><strong>{task?.title||"Faza projekta"}</strong><span className={"pill"+(request.status==="accepted"?"":"")}>{request.status==="pending"?"Čeka odluku":request.status==="accepted"?"Prihvaćeno":"Odbijeno"}</span></div>
     <p className="muted" style={{margin:"7px 0"}}>Dosadašnji rok: {request.original_start?new Date(request.original_start+"T12:00:00").toLocaleDateString("hr-HR"):"nije određen"} – {request.original_end?new Date(request.original_end+"T12:00:00").toLocaleDateString("hr-HR"):"nije određen"}</p>
     <p style={{margin:"4px 0",fontWeight:700}}>Predloženo: {new Date(request.proposed_start+"T12:00:00").toLocaleDateString("hr-HR")} – {new Date(request.proposed_end+"T12:00:00").toLocaleDateString("hr-HR")}</p>
     <p style={{margin:"7px 0",whiteSpace:"pre-wrap"}}>{request.reason}</p>
     {request.decision_note&&<small className="muted">Napomena klijenta: {request.decision_note}</small>}
     {client&&request.status==="pending"&&<div className="form" style={{marginTop:12}}><div className="field"><label>Napomena uz odluku (neobavezno)</label><input maxLength={1000} value={scheduleDecisionNote} onChange={e=>setScheduleDecisionNote(e.target.value)}/></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" disabled={scheduleBusy} onClick={()=>decideScheduleChange(request.id,"accepted")}>Prihvati novi termin</button><button type="button" className="light" disabled={scheduleBusy} onClick={()=>decideScheduleChange(request.id,"rejected")}>Odbij prijedlog</button></div></div>}
     <small className="muted">Poslano {new Date(request.created_at).toLocaleString("hr-HR")}{request.decided_at?" · odluka "+new Date(request.decided_at).toLocaleString("hr-HR"):""}</small>
    </div></article>})}</div>
    {profile?.role==="contractor"&&acceptedQuote?.contractor_id===profile?.id&&project.status!=="completed"&&<form className="form" style={{marginTop:18,paddingTop:16,borderTop:"1px solid var(--line)"}} onSubmit={submitScheduleChange}>
     <h3>Predloži novi termin faze</h3><div className="field"><label>Faza radova</label><select required value={scheduleTaskId} onChange={e=>setScheduleTaskId(e.target.value)}><option value="">Odaberi nedovršenu fazu</option>{tasks.filter(task=>!task.is_completed).map(task=><option key={task.id} value={task.id}>{task.title} · {task.phase}</option>)}</select></div>
     <div className="grid2"><div className="field"><label>Novi početak</label><input required type="date" value={scheduleProposalStart} onChange={e=>setScheduleProposalStart(e.target.value)}/></div><div className="field"><label>Novi završetak</label><input required type="date" min={scheduleProposalStart||undefined} value={scheduleProposalEnd} onChange={e=>setScheduleProposalEnd(e.target.value)}/></div></div>
     <div className="field"><label>Zašto se termin mijenja?</label><textarea required minLength={5} maxLength={1200} value={scheduleReason} onChange={e=>setScheduleReason(e.target.value)} placeholder="Npr. čekanje isporuke materijala, dodatni radovi ili vremenski uvjeti."/></div>
     <button type="submit" disabled={scheduleBusy||!scheduleTaskId||!scheduleProposalStart||!scheduleProposalEnd||scheduleProposalEnd<scheduleProposalStart}>{scheduleBusy?"Šaljem…":"Pošalji prijedlog klijentu"}</button>
    </form>}
   </div>}
  </section>
  <section className="section"><div className="sectionhead"><div><h2>Razgovor i dogovori</h2><p className="muted">Sve poruke i dogovori ostaju zabilježeni uz ovaj projekt.</p></div><span className={"chat-live-indicator"+(chatLive?" is-live":"")}>{chatLive?"UŽIVO":"PORUKE"}</span></div><div className="panel"><div className="chat-thread" aria-live="polite">{messages.length===0?<div className="chat-empty"><strong>Dogovorite sve na jednom mjestu.</strong><p className="muted">Pošaljite prvu poruku, fotografiju ili dokument vezan uz renovaciju.</p></div>:messages.map(m=><article className={"chat-message"+(m.sender_id===profile?.id?" is-mine":"")} key={m.id}><div className="chat-message-meta"><strong>{m.sender_id===profile?.id?"Ti":profile?.role==="contractor"?"Klijent":"Izvođač"}</strong><time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString("hr-HR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</time></div>{m.body&&<p className="chat-message-body">{m.body}</p>}{m.attachment_path&&<div className="chat-attachment">{m.attachment_url?(m.attachment_mime_type?.startsWith("image/")?<a href={m.attachment_url} target="_blank" rel="noreferrer"><img src={m.attachment_url} alt={m.attachment_name||"Privitak iz razgovora"}/><span>{m.attachment_name}</span></a>:<a href={m.attachment_url} target="_blank" rel="noreferrer"><span className="chat-file-icon">↗</span><span>{m.attachment_name||"Otvori privitak"}</span><small>{m.attachment_size_bytes?(m.attachment_size_bytes/1024/1024).toFixed(2)+" MB":"Privitak"}</small></a>):<span className="muted">Privitak se trenutno ne može otvoriti.</span>}</div>}</article>)}</div>{(client||isProjectMember)?<form className="chat-composer" onSubmit={postMessage}><textarea aria-label="Poruka" maxLength={5000} value={msg} onChange={e=>setMsg(e.target.value)} placeholder="Napiši poruku… (Enter šalje, Shift + Enter novi red)" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(!chatBusy&&(msg.trim()||chatFile))e.currentTarget.form?.requestSubmit();}}}/><div className="chat-composer-footer">{chatAttachmentsAvailable&&<div className="chat-attach-control"><label htmlFor="project-chat-file">＋ Dodaj privitak</label><input id="project-chat-file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf,text/plain,.docx,.xlsx" onChange={e=>setChatFile(e.target.files?.[0]||null)}/>{chatFile&&<span title={chatFile.name}>{chatFile.name} <button type="button" className="chat-remove-file" onClick={()=>{setChatFile(null);const picker=document.getElementById("project-chat-file") as HTMLInputElement|null;if(picker)picker.value="";}}>×</button></span>}</div>}<button type="submit" disabled={chatBusy||(!msg.trim()&&!chatFile)}>{chatBusy?"Šaljem…":"Pošalji ↑"}</button></div>{chatAttachmentsAvailable?<small className="muted">Fotografije, PDF, Word, Excel ili TXT · do 15 MB · privatno dostupno samo sudionicima projekta.</small>:<small className="muted">Slanje privitaka bit će dostupno nakon aktivacije nadogradnje razgovora.</small>}</form>:<p className="muted" style={{marginTop:14}}>Razgovor se otvara nakon što klijent prihvati tvoj iskaz interesa ili ponudu.</p>}<small className="muted" style={{display:"block",marginTop:10}}>Dogovarajte cijene, opseg radova i rokove ovdje kako bi dogovor ostao vezan uz projekt. Za promjenu ugovorenog opsega koristite zaseban prijedlog dodatnih radova.</small></div></section>
 </div></main>;
}
