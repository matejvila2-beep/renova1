"use client";
import Link from "next/link";
import CompactDetails from "../compact-details";
import {useEffect,useMemo,useState} from "react";
import {useParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {parseProjectBudget} from "@/lib/project-form-numbers";
import {readQuoteDecimal} from "@/lib/quote-decimal";
import ExternalQuotePanel from "./external-quote-panel";
import OwnerProjectSummary from "../owner-project-summary";
import {summarizeProject} from "@/lib/project-overview";

import { getProjectNextAction, getQuoteSaveError } from "@/lib/project-next-action";

type ProjectUpdate={id:string;title:string;body:string|null;photo_paths:string[];created_at:string};
type ProjectTask={id:string;phase:string;title:string;weight:number;is_completed:boolean;created_by:string;created_at:string;planned_start:string|null;planned_end:string|null;estimated_cost_eur:number};
type ProjectExpense={id:string;category:string;title:string;vendor:string|null;amount_eur:number;expense_date:string;notes:string|null;created_by:string;receipt_path:string|null;receipt_url?:string|null};
type ProjectMessage={id:string;sender_id:string;body:string;created_at:string};
type Quote={id:string;contractor_id:string;total_eur:number;description:string|null;status:string;created_at?:string;company_name?:string};
type ContractorInterest={id:string;project_id:string;contractor_id:string;proposed_start_date:string|null;proposed_end_date:string|null;message:string|null;status:string;created_at:string;company_name?:string};
type QuoteLineItem={id:string;quote_id:string;name:string;category:string;quantity:number;unit:string;unit_price_eur:number;vat_rate_percent:number;price_includes_vat:boolean;line_total_eur:number};
type Photo={path:string;url:string;title:string;created_at:string};
type WorkItem={key:string;name:string;quantity:string;unit:string;unitPrice:string;category:string;vatRate:string;priceIncludesVat:boolean};

const newItem=():WorkItem=>({key:crypto.randomUUID(),name:"",quantity:"1",unit:"kom",unitPrice:"",category:"radovi",vatRate:"25",priceIncludesVat:true});

export default function Projekt(){
 const {id}=useParams<{id:string}>();
 const [project,setProject]=useState<any>(null);
 const [loadState,setLoadState]=useState<"loading"|"unavailable"|"error"|"ready">("loading");
 const [retryCount,setRetryCount]=useState(0);
 const [quoteDecision,setQuoteDecision]=useState<string|null>(null);
 const [messageBusy,setMessageBusy]=useState(false);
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
 const [expenseAmountIssue,setExpenseAmountIssue]=useState("");
 const [expenseDate,setExpenseDate]=useState(new Date().toISOString().slice(0,10));
 const [expenseNotes,setExpenseNotes]=useState("");
 const [receiptFile,setReceiptFile]=useState<File|null>(null);
 const [expenseBusy,setExpenseBusy]=useState(false);
 const [items,setItems]=useState<WorkItem[]>([newItem()]);
 const [quoteBusy,setQuoteBusy]=useState(false);
 const [quoteSaveError,setQuoteSaveError]=useState("");
 const [description,setDescription]=useState("");
 const [note,setNote]=useState("");
 const [msg,setMsg]=useState("");
 const [files,setFiles]=useState<File[]>([]);
 const [uploading,setUploading]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 const [review,setReview]=useState<any>(null);
 const [reviewRating,setReviewRating]=useState("5");
 const [reviewComment,setReviewComment]=useState("");
 const [reviewBusy,setReviewBusy]=useState(false);

 async function load(){
  const db=createClient();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError&&authError.name!=="AuthSessionMissingError"&&authError.status!==401)throw authError;
  if(!user){location.replace("/prijava?mode=login&next="+encodeURIComponent("/projekt/"+encodeURIComponent(id)));return;}
  const [p,me,q,u,m,ex,member,rv]=await Promise.all([
   db.from("projects").select("*").eq("id",id).maybeSingle(),
   db.from("profiles").select("*").eq("id",user.id).single(),
   db.from("quotes").select("*").eq("project_id",id).order("created_at",{ascending:false}),
   db.from("project_updates").select("*").eq("project_id",id).order("created_at",{ascending:false}),
   db.from("project_messages").select("*").eq("project_id",id).order("created_at",{ascending:true}),
   db.from("project_expenses").select("*").eq("project_id",id).order("expense_date",{ascending:false}),
   db.from("project_members").select("user_id").eq("project_id",id).eq("user_id",user.id).maybeSingle(),
      db.from("contractor_reviews").select("*").eq("project_id",id).maybeSingle()
  ]);
  if(p.error)throw p.error;
  if(!p.data){setProject(null);setLoadState("unavailable");return;}
  if(me.error)throw me.error;if(q.error)throw q.error;if(u.error)throw u.error;if(m.error)throw m.error;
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
  setProject(p.data);setProfile(me.data);setReview(rv.data);setQuotes(enrichedQuotes);setQuoteLineItems((lineRows||[]) as QuoteLineItem[]);setUpdates(u.data||[]);setTasks((taskRows||[]) as ProjectTask[]);setMessages(m.data||[]);setExpenses(expensesWithUrls);
  const paths=(u.data||[]).flatMap((item:ProjectUpdate)=> (item.photo_paths||[]).map(path=>({path,title:item.title,created_at:item.created_at})));
  const signed=await Promise.all(paths.map(async (photo:any)=>{const {data,error}=await db.storage.from("project-photos").createSignedUrl(photo.path,3600);return error?null:{...photo,url:data.signedUrl};}));
  setPhotos(signed.filter(Boolean) as Photo[]);setLoadState("ready");
 }
 useEffect(()=>{
  setProject(null);setLoadState("loading");setError("");setSuccess("");
  if(new URLSearchParams(window.location.search).get("plan")==="greska")setError("Projekt je spremljen bez početnog rasporeda. Zadatke možeš dodati ručno.");
  load().catch(()=>{setLoadState("error");setError("");});
 },[id,retryCount]);

 const lineItems=useMemo(()=>items.map(item=>{
  const quantity=readQuoteDecimal(item.quantity),price=readQuoteDecimal(item.unitPrice);
  return {...item,quantityNumber:quantity.value,quantityPrecise:quantity.precise,priceNumber:price.value,pricePrecise:price.precise,vatRateNumber:Number(item.vatRate)};
 }),[items]);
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
 const quoteIssues=lineItems.map(item=>{
  if(item.name.trim().length<2||item.name.trim().length>70)return {field:"name",message:"Unesi naziv od 2 do 70 znakova."};
  if(!Number.isFinite(item.quantityNumber)||item.quantityNumber<0.01||item.quantityNumber>1000000)return {field:"quantity",message:"Unesi količinu između 0,01 i 1.000.000."};
  if(!item.quantityPrecise)return {field:"quantity",message:"Količina može imati najviše dvije decimale."};
  if(!item.unit.trim()||item.unit.trim().length>8)return {field:"unit",message:"Unesi jedinicu mjere do 8 znakova, npr. m² ili kom."};
  if(!item.unitPrice.trim()||!Number.isFinite(item.priceNumber)||item.priceNumber<0||item.priceNumber>100000000)return {field:"price",message:"Unesi cijenu po jedinici između 0 i 100.000.000 €."};
  if(!item.pricePrecise)return {field:"price",message:"Cijena po jedinici može imati najviše dvije decimale."};
  if(!["25","13","5","0"].includes(item.vatRate))return {field:"vat",message:"Odaberi jednu od ponuđenih stopa PDV-a."};
  return null;
 });
 const firstQuoteIssue=quoteIssues.findIndex(Boolean);
 const quoteTotalIssue=!Number.isFinite(total)||total<=0?"Ukupna cijena mora biti veća od 0 €.":total>100000000?"Ukupna cijena je previsoka. Provjeri unesene iznose.":"";
 const quoteReady=items.length>0&&firstQuoteIssue===-1&&!quoteTotalIssue;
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
  e.preventDefault();if(quoteBusy)return;setError("");setSuccess("");setQuoteSaveError("");setQuoteBusy(true);
  try{
   if(!quoteReady)throw new Error(firstQuoteIssue>=0?"Stavka "+(firstQuoteIssue+1)+": "+quoteIssues[firstQuoteIssue]?.message:quoteTotalIssue||"Dodaj stavku u ponudu.");
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const fullDescription=[description.trim()||"Ponuda radova i materijala.", "",`NETO: ${formatEUR(totalNet)}`,`PDV: ${formatEUR(totalVat)}`,`UKUPNO S PDV-om: ${formatEUR(total)}`].join("\n").slice(0,2950);
   const {error}=await db.rpc("submit_contractor_quote",{p_project_id:id,p_total_eur:Number(total.toFixed(2)),p_description:fullDescription,p_items:pricedItems.map(item=>({name:item.name.trim(),category:item.category,quantity:item.quantityNumber,unit:item.unit.trim(),unit_price_eur:Number(item.priceNumber.toFixed(2)),vat_rate_percent:Number(item.vatRate),price_includes_vat:item.priceIncludesVat,line_total_eur:Number(item.gross.toFixed(2))}))});
   if(error){setQuoteSaveError(getQuoteSaveError(error));return;}
   setItems([newItem()]);setDescription("");setSuccess("Ponuda je spremljena u projektu.");await load().catch(()=>setError("Ponuda je spremljena, ali prikaz nije osvježen. Ponovno učitaj projekt prije slanja nove ponude."));
  }catch(e){setQuoteSaveError(e instanceof Error?e.message:"Spremanje ponude nije potvrđeno.");}
  finally{setQuoteBusy(false);}
 }
 async function expressInterest(e:React.FormEvent){
  e.preventDefault();if(interestBusy)return;setError("");setSuccess("");
  const today=new Date();const todayString=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  if(interestStart&&interestStart<todayString){setError("Početak radova ne može biti u prošlosti. Odaberi današnji ili budući datum.");return;}
  if(interestEnd&&interestEnd<todayString){setError("Završetak radova ne može biti u prošlosti.");return;}
  if(interestStart&&interestEnd&&interestEnd<interestStart){setError("Završetak radova ne može biti prije početka.");return;}
  setInterestBusy(true);
  try{const db=createClient();const {error}=await db.rpc("express_contractor_interest",{p_project_id:id,p_start_date:interestStart||null,p_end_date:interestEnd||null,p_message:interestMessage.trim()||null});if(error?.code==="23505"){setError("Iskaz interesa već postoji za ovaj projekt.");await load().catch(()=>{});return;}if(error)throw error;setSuccess("Iskaz interesa spremljen je u projektu.");await load().catch(()=>setError("Iskaz interesa spremljen je, ali prikaz nije osvježen."));}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu poslati interes.");}finally{setInterestBusy(false);}
 }
 async function decideInterest(interestId:string,decision:"accepted"|"declined"){
  setError("");setSuccess("");setInterestBusy(true);
  try{const db=createClient();const {error}=await db.rpc("decide_contractor_interest",{p_interest_id:interestId,p_decision:decision});if(error)throw error;setSuccess(decision==="accepted"?"Interes je prihvaćen. Izvođač sada može sudjelovati u razgovoru; izmjene projekta ostaju pod tvojom kontrolom.":"Interes je odbijen.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Ne mogu spremiti odluku.");}finally{setInterestBusy(false);}
 }
 async function decide(qid:string,status:string){
  setError("");setSuccess("");
  if(quoteDecision)return;
  setQuoteDecision(qid);
  try{
   const db=createClient();
   const {data,error}=await db.from("quotes").update({status}).eq("id",qid).eq("project_id",id).eq("status","sent").select("id,status").maybeSingle();
   if(error)throw error;
   if(data?.id!==qid||data.status!==status){setError("Odluka nije potvrđena. Ponovno učitaj ponude i provjeri njihov trenutačni status.");await load();return;}
   setSuccess(status==="accepted"?"Ponuda je prihvaćena.":"Ponuda je odbijena.");
   await load().catch(()=>setError("Odluka je spremljena, ali prikaz nije osvježen. Ponovno učitaj projekt prije nove odluke."));
  }catch(e){setError(e instanceof Error?e.message:"Greška pri odluci.");}
  finally{setQuoteDecision(null);}
 }
 async function markProjectCompleted(){
  setError("");setSuccess("");
  try{const db=createClient();const {error}=await db.rpc("complete_project",{p_project_id:id});if(error)throw error;setSuccess("Projekt je označen kao dovršen. Sada možeš ocijeniti izvođača.");await load();}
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
  const weight=Number(taskWeight);
  if(taskTitle.trim().length<2){setError("Naziv zadatka mora imati barem 2 znaka.");return;}
  if(!Number.isFinite(weight)||weight<=0||weight>1000){setError("Težina zadatka mora biti između 0 i 1000.");return;}
  setTaskBusy(true);
  try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   if(taskStart&&taskEnd&&taskEnd<taskStart)throw new Error("Završetak ne može biti prije početka.");
   const parsedCost=parseProjectBudget(taskCost);if(parsedCost.kind==="invalid")throw new Error("Unesi valjanu procjenu troška, npr. 25,50 €.");
   const cost=parsedCost.kind==="amount"?parsedCost.amount:0;
   const {error}=await db.from("project_tasks").insert({project_id:id,created_by:user.id,phase:taskPhase,title:taskTitle.trim(),weight:Number(weight.toFixed(2)),planned_start:taskStart||null,planned_end:taskEnd||null,estimated_cost_eur:Number(cost.toFixed(2))});
   if(error)throw error;setTaskTitle("");setTaskWeight("1");setTaskStart("");setTaskEnd("");setTaskCost("0");setSuccess("Zadatak je dodan u plan projekta.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Greška pri dodavanju zadatka.");}finally{setTaskBusy(false);}
 }
 async function toggleTask(task:ProjectTask){
  setError("");setSuccess("");
  try{const db=createClient();const {error}=await db.from("project_tasks").update({is_completed:!task.is_completed}).eq("id",task.id);if(error)throw error;await load();}
  catch(e){setError(e instanceof Error?e.message:"Greška pri ažuriranju zadatka.");}
 }
 async function removeTask(taskId:string){
  setError("");setSuccess("");
  try{const db=createClient();const {error}=await db.from("project_tasks").delete().eq("id",taskId);if(error)throw error;setSuccess("Zadatak je uklonjen.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Greška pri brisanju zadatka.");}
 }
 async function addExpense(e:React.FormEvent){
  e.preventDefault();setError("");setSuccess("");
  setExpenseAmountIssue("");
  const parsedAmount=parseProjectBudget(expenseAmount);
  if(!expenseTitle.trim()||expenseTitle.trim().length<2) {setError("Unesi naziv troška.");return;}
  if(parsedAmount.kind!=="amount"||parsedAmount.amount<=0){setExpenseAmountIssue("Unesi iznos od 0,01 do 100.000.000 € s najviše dvije decimale, npr. 25,50.");document.getElementById("expense-amount")?.focus();return;}
  const amount=parsedAmount.amount;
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
  e.preventDefault();if(messageBusy||!msg.trim())return;
  setError("");setSuccess("");setMessageBusy(true);
  try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const {error}=await db.from("project_messages").insert({project_id:id,sender_id:user.id,body:msg.trim()});if(error)throw error;
   setMsg("");setSuccess("Poruka je spremljena u razgovoru.");
   await load().catch(()=>setError("Poruka je spremljena, ali razgovor nije osvježen. Ponovno učitaj projekt prije ponovnog slanja."));
  }catch(e){setError(e instanceof Error?e.message:"Greška pri slanju poruke.");}
  finally{setMessageBusy(false);}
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
 useEffect(()=>{
  const anchor=location.hash;
  if(loadState==="ready"&&["#razgovor","#ponude","#sastavi-ponudu"].includes(anchor))document.getElementById(anchor.slice(1))?.scrollIntoView();
 },[id,loadState]);
 if(!project)return <main className="page"><div className="wrap"><Link href="/dashboard">← Moje renovacije</Link><div className="panel" style={{marginTop:20}}>
  {loadState==="loading"?<p role="status">Učitavam projekt…</p>:loadState==="unavailable"?<><h1>Projekt nije dostupan</h1><p>Projekt ne postoji ili ga ovaj račun ne može otvoriti.</p><Link className="btn" href="/dashboard">Otvori moje renovacije</Link></>:<><h1>Projekt se nije učitao</h1><p role="alert">Dio podataka nije dostupan. Pokušaj ponovno prije nove odluke.</p><button type="button" onClick={()=>setRetryCount(n=>n+1)}>Pokušaj ponovno</button></>}
 </div></div></main>;
 const client=profile?.role==="client";
 const canUseConversation=project.client_id===profile?.id||isProjectMember;
 const ownQuote=quotes.find(q=>q.contractor_id===profile?.id);
 const ownInterest=interests.find(i=>i.contractor_id===profile?.id);
 const hasAcceptedQuote=quotes.some(q=>q.status==="accepted");
 const next=getProjectNextAction({status:project.status,role:profile?.role,isOwner:client&&project.client_id===profile?.id,isMember:isProjectMember,
  quoteCount:quotes.length,sentQuotes:quotes.filter(q=>q.status==="sent").length,acceptedQuote:hasAcceptedQuote,ownQuoteStatus:ownQuote?.status,
  ownInterestStatus:ownInterest?.status,pendingInterests:interests.filter(i=>i.status==="pending").length,hasReview:!!review});
 const projectStatusLabel=({open:"Otvoren za ponude",quoted:hasAcceptedQuote?"Ponuda prihvaćena":"Ponude u obradi",in_progress:"Radovi u tijeku",completed:"Dovršen",cancelled:"Otkazan"} as Record<string,string>)[project.status]||"Status projekta";
 const comparableQuotes=quotes.filter(q=>q.status==="sent"||q.status==="accepted");
 const sortedQuotes=[...comparableQuotes].sort((a,b)=>Number(a.total_eur)-Number(b.total_eur));
 const lowestQuote=sortedQuotes[0];
 const averageQuote=comparableQuotes.length?comparableQuotes.reduce((sum,q)=>sum+Number(q.total_eur),0)/comparableQuotes.length:0;
 const plannedCosts=tasks.reduce((sum,task)=>sum+Number(task.estimated_cost_eur||0),0);
 const ownerView=client&&project.client_id===profile?.id;
 const projectSummary=ownerView?summarizeProject(project.budget_eur,tasks,expenses,quotes):null;
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">← Moje renovacije</Link></nav>
  <header className="pagehead"><div className="eyebrow">{project.city} · {project.property_type}</div><h1>{project.title}</h1><p className="muted">{project.area_m2} m² · {projectStatusLabel} · {project.progress_percent}% dovršeno</p><div className="progress"><span style={{width:project.progress_percent+"%"}}/></div></header>
  {canUseConversation&&<nav aria-label="Brzi pristup razgovoru" style={{marginBottom:16}}><a className="btn light" href="#razgovor">Otvori razgovor →</a></nav>}
  {error&&<div role="alert" className="notice error" style={{marginBottom:14}}>{error}</div>}{success&&<div role="status" className="notice" style={{marginBottom:14}}>{success}</div>}
  {next&&<section aria-labelledby="sljedeci-korak" className="panel" style={{marginBottom:16,borderLeft:"4px solid #34764d",display:"flex",gap:14,flexWrap:"wrap",alignItems:"center",justifyContent:"space-between"}}>
   <div style={{flex:"1 1 16rem",minWidth:0}}><span className="eyebrow">{next.label} · SLJEDEĆI KORAK</span><h2 id="sljedeci-korak" style={{margin:"6px 0"}}>{next.title}</h2><p className="muted" style={{margin:0}}>{next.description}</p></div>
   {next.target&&next.action&&<a className="btn" href={next.target}>{next.action}</a>}
  </section>}
  {projectSummary&&<OwnerProjectSummary key={id} summary={projectSummary} propertyType={project.property_type} area={project.area_m2}/>}
  <section className="section" id="plan-radova"><div className="sectionhead"><div><h2>Napredak projekta</h2><p className="muted">Postotak se automatski računa prema težini dovršenih zadataka.</p></div><strong style={{fontSize:28}}>{project.progress_percent||0}%</strong></div>
   <div className="progress" style={{height:12,marginBottom:16}}><span style={{width:(project.progress_percent||0)+"%"}}/></div>
   <div className="panel" style={{marginBottom:14}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{tasks.filter(t=>t.is_completed).length} od {tasks.length} zadataka dovršeno</strong><span className="muted">{tasks.reduce((sum,t)=>sum+Number(t.weight),0)>0?Math.round(tasks.filter(t=>t.is_completed).reduce((sum,t)=>sum+Number(t.weight),0)/tasks.reduce((sum,t)=>sum+Number(t.weight),0)*100):0}% po težini</span></div></div>
   {tasks.length===0&&<p className="muted">Još nema zadataka. Dodajte faze i radove kako bi se napredak počeo računati.</p>}
   <div className="list">{tasks.map(task=><div className="item task-row" key={task.id}><div className="task-main" style={{display:"flex",alignItems:"center",gap:12,flex:1,minWidth:0}}>{client&&<input type="checkbox" checked={task.is_completed} onChange={()=>toggleTask(task)} aria-label={"Označi zadatak: "+task.title}/>}<div><strong style={{textDecoration:task.is_completed?"line-through":"none"}}>{task.title}</strong><p className="muted">{task.phase} · težina {Number(task.weight)} · {Number(task.estimated_cost_eur||0)>0?"procjena "+formatEUR(Number(task.estimated_cost_eur)):"trošak nije procijenjen"}</p><small className="muted">{task.planned_start?new Date(task.planned_start+"T12:00:00").toLocaleDateString("hr-HR"):"Bez početka"} – {task.planned_end?new Date(task.planned_end+"T12:00:00").toLocaleDateString("hr-HR"):"Bez završetka"}</small></div></div><div className="task-actions"><span className="pill">{task.is_completed?"Dovršeno":"U tijeku"}</span>{client&&<button type="button" className="light" onClick={()=>removeTask(task.id)}>Ukloni</button>}</div></div>)}</div>
   {client&&<form className="form panel" onSubmit={addTask} style={{marginTop:16}}><h3>Dodaj zadatak</h3><div className="field"><label htmlFor="task-title">Naziv radova / zadatka</label><input id="task-title" required minLength={2} maxLength={160} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="Npr. Postavljanje keramike u kupaonici"/></div><div className="grid2"><div className="field"><label>Faza</label><select value={taskPhase} onChange={e=>setTaskPhase(e.target.value)}><option>Priprema</option><option>Rušenje</option><option>Instalacije</option><option>Građevinski radovi</option><option>Podovi i keramika</option><option>Stolarija</option><option>Bojanje i završni radovi</option><option>Namještaj i oprema</option><option>Ostalo</option></select></div><div className="field"><label>Težina zadatka</label><input type="number" min="0.1" max="1000" step="0.1" value={taskWeight} onChange={e=>setTaskWeight(e.target.value)}/><small className="muted">Veća težina znači veći utjecaj na ukupni postotak.</small></div></div><div className="grid2"><div className="field"><label htmlFor="task-start">Planirani početak</label><input id="task-start" type="date" value={taskStart} onChange={e=>setTaskStart(e.target.value)}/></div><div className="field"><label htmlFor="task-end">Planirani završetak</label><input id="task-end" type="date" value={taskEnd} onChange={e=>setTaskEnd(e.target.value)}/></div></div><div className="field"><label htmlFor="task-cost">Procjena troška (€)</label><input id="task-cost" type="text" inputMode="decimal" maxLength={12} value={taskCost} onChange={e=>setTaskCost(e.target.value)}/></div><button type="submit" disabled={taskBusy}>{taskBusy?"Dodajem…":"Dodaj zadatak"}</button></form>}
  </section>
{!ownerView&&<div className="panel" style={{marginBottom:16}}><h3>Planirani troškovi radova</h3><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{plannedCosts>0?formatEUR(plannedCosts):"Još nema unesenih procjena"}</strong><span className="muted">Zbroj ručno unesenih procjena zadataka</span></div>{project.budget_eur&&plannedCosts>0&&<p className="muted">Razlika prema budžetu: {formatEUR(Number(project.budget_eur)-plannedCosts)}</p>}</div>}
  <div className="panel"><h2>Opis projekta</h2><p>{project.description||"Nema dodatnog opisa."}</p><p className="muted">Budžet: {project.budget_eur?Number(project.budget_eur).toLocaleString("hr-HR")+" €":"Nije naveden"}</p></div>
  {client?<section className="section" id="ponude"><h2>Usporedba ponuda</h2>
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
      {q.status==="sent"&&project.status==="open"&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" disabled={!!quoteDecision} onClick={()=>decide(q.id,"accepted")}>{quoteDecision===q.id?"Spremam…":"Prihvati"}</button><button type="button" className="light" disabled={!!quoteDecision} onClick={()=>decide(q.id,"rejected")}>Odbij</button></div>}
     </div>;
    })}{quotes.length===0&&<p className="muted">Još nema ponuda spremljenih kroz RENOVU. Ponudu koju već imaš možeš dodati ispod.</p>}</div>
    <ExternalQuotePanel projectId={id} clientId={profile.id} budgetEur={project.budget_eur==null?null:Number(project.budget_eur)} city={project.city||""}/>
    <p className="muted" style={{fontSize:12,marginTop:12}}>Usporedba prikazuje cijene i opise koje su poslali izvođači. Prije prihvaćanja provjeri opseg radova, materijale i rokove.</p>
  </section>:profile?.role==="contractor"&&project.status==="open"&&!ownQuote&&<div className="panel" id="sastavi-ponudu" style={{marginTop:24}}>
   <h2>Sastavi ponudu</h2>
   {quoteSaveError&&<p className="notice error" role="alert">{quoteSaveError}{quoteSaveError.startsWith("Dovrši javni profil")&&<> <Link href="/izvodac-profil">Otvori profil izvođača</Link></>}</p>}
   <p className="muted">Unesi radove, količine, jedinične cijene i uvjete ponude. Ukupni iznos izračunava se automatski iz tvojih stavki.</p>
   <form className="form" onSubmit={offer}>
    <div className="field"><label>Stavke radova i materijala</label>
     <div style={{display:"grid",gap:10}}>
      {items.map((item,index)=><div key={item.key} className="panel" style={{padding:12}}>
       <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:8}}><strong>Stavka {index+1}</strong>{items.length>1&&<button type="button" className="light" onClick={()=>setItems(current=>current.filter(row=>row.key!==item.key))}>Ukloni</button>}</div>
       <div className="field"><label htmlFor={"quote-name-"+index}>Naziv rada / materijala</label><input id={"quote-name-"+index} aria-describedby={quoteIssues[index]?.field==="name"?"quote-issue-"+index:undefined} required maxLength={70} value={item.name} placeholder="Npr. Postavljanje keramičkih pločica" onChange={e=>updateItem(item.key,"name",e.target.value)}/></div>
       <div className="grid2">
        <div className="field"><label htmlFor={"quote-quantity-"+index}>Količina</label><input id={"quote-quantity-"+index} aria-describedby={quoteIssues[index]?.field==="quantity"?"quote-issue-"+index:undefined} required inputMode="decimal" maxLength={14} placeholder="Npr. 2,50" value={item.quantity} onChange={e=>updateItem(item.key,"quantity",e.target.value)}/></div>
        <div className="field"><label htmlFor={"quote-unit-"+index}>Jedinica</label><input id={"quote-unit-"+index} aria-describedby={quoteIssues[index]?.field==="unit"?"quote-issue-"+index:undefined} required maxLength={8} value={item.unit} placeholder="m², kom, sat…" onChange={e=>updateItem(item.key,"unit",e.target.value)}/></div>
       </div>
       <div className="grid2"><div className="field"><label htmlFor={"quote-category-"+index}>Vrsta stavke</label><select id={"quote-category-"+index} aria-describedby={quoteIssues[index]?.field==="category"?"quote-issue-"+index:undefined} value={item.category} onChange={e=>updateItem(item.key,"category",e.target.value)}><option value="radovi">Rad</option><option value="materijal">Materijal</option><option value="oprema">Oprema</option><option value="prijevoz">Prijevoz</option><option value="ostalo">Ostalo</option></select></div><div className="field"><label htmlFor={"quote-vat-"+index}>Stopa PDV-a</label><select id={"quote-vat-"+index} aria-describedby={quoteIssues[index]?.field==="vat"?"quote-issue-"+index:undefined} value={item.vatRate} onChange={e=>updateItem(item.key,"vatRate",e.target.value)}><option value="25">25%</option><option value="13">13%</option><option value="5">5%</option><option value="0">0%</option></select></div></div>
       <div className="field"><label htmlFor={"quote-price-"+index}>Cijena po jedinici (€)</label><input id={"quote-price-"+index} aria-describedby={quoteIssues[index]?.field==="price"?"quote-issue-"+index:undefined} required inputMode="decimal" maxLength={15} value={item.unitPrice} placeholder="0,00" onChange={e=>updateItem(item.key,"unitPrice",e.target.value)}/></div>
       <label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked={item.priceIncludesVat} onChange={e=>setItems(current=>current.map(row=>row.key===item.key?{...row,priceIncludesVat:e.target.checked}:row))}/> Cijena uključuje PDV</label>
       {quoteIssues[index]&&<p id={"quote-issue-"+index} className="muted" style={{margin:"4px 0",fontSize:14}}>{quoteIssues[index]?.message}</p>}
       <small className="muted">Iznos stavke s PDV-om: {formatEUR(pricedItems.find(row=>row.key===item.key)?.gross||0)} · {item.category==="radovi"?"Rad":item.category==="materijal"?"Materijal":item.category} · PDV {item.vatRate}% {item.priceIncludesVat?"uključen u cijenu":"dodaje se na cijenu"}</small>
      </div>)}
     </div>
     <button type="button" className="light" disabled={items.length>=12} onClick={()=>{if(items.length<12)setItems(current=>[...current,newItem()]);}}>+ Dodaj stavku (do 12)</button>
    </div>
    <div className="panel"><small className="muted">Obračun ponude</small><div style={{display:"grid",gap:6,marginTop:8}}><div style={{display:"flex",justifyContent:"space-between",gap:12}}><span>Neto iznos</span><strong>{formatEUR(totalNet)}</strong></div><div style={{display:"flex",justifyContent:"space-between",gap:12}}><span>PDV ukupno</span><strong>{formatEUR(totalVat)}</strong></div><div style={{display:"flex",justifyContent:"space-between",gap:12,borderTop:"1px solid var(--border,#ddd)",paddingTop:8}}><strong>Ukupno s PDV-om</strong><strong>{formatEUR(total)}</strong></div></div><small className="muted">Za svaku stavku PDV se računa prema odabranoj stopi i tome je li unesena jedinična cijena već uključivala PDV. Ukupan iznos je iznos za plaćanje.</small></div>
    <div className="field"><label>Opis ponude</label><textarea rows={8} maxLength={1200} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Opiši opseg radova, rok izvođenja, jamstvo, način plaćanja i druge važne uvjete."/><small className="muted">{description.length}/1200 znakova</small></div>
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          {!quoteReady&&<p id="quote-submit-hint" className="muted" style={{margin:"0 0 6px",flexBasis:"100%"}}>{firstQuoteIssue>=0?<><a href={"#quote-"+quoteIssues[firstQuoteIssue]?.field+"-"+firstQuoteIssue} onClick={event=>{const target=document.getElementById("quote-"+quoteIssues[firstQuoteIssue]?.field+"-"+firstQuoteIssue);if(target){event.preventDefault();target.focus();}}} style={{textDecoration:"underline"}}>Provjeri stavku {firstQuoteIssue+1}</a>: {quoteIssues[firstQuoteIssue]?.message}</>:quoteTotalIssue||"Dodaj stavku prije slanja."}</p>}
          <button type="submit" aria-describedby={quoteReady?undefined:"quote-submit-hint"} disabled={quoteBusy||!quoteReady}>{quoteBusy?"Šaljem ponudu…":"Pošalji ponudu klijentu · "+formatEUR(total)}</button>
    </div>
       </form>
  </div>}
  {profile?.role==="contractor"&&quotes.filter(q=>q.contractor_id===profile.id).length>0&&<section className="section" id="moja-ponuda"><h2>Moja ponuda za ovaj projekt</h2><div className="list">{quotes.filter(q=>q.contractor_id===profile.id).map(q=><div className="item" key={q.id}><div style={{minWidth:0}}><strong>{formatEUR(Number(q.total_eur))}</strong><p className="muted">{q.status==="sent"?"Čeka odgovor klijenta":q.status==="accepted"?"Klijent je prihvatio ponudu":q.status==="rejected"?"Ponuda nije prihvaćena":q.status}</p></div><button type="button" className="light" onClick={()=>exportQuotePdf(q)}>Ispiši / Spremi kao PDF</button></div>)}</div>{ownQuote?.status==="sent"&&<p className="notice" role="status">Ponuda je već poslana. Ne možeš poslati drugu ponudu za isti projekt; pričekaj odgovor klijenta.</p>}</section>}
  {client&&<section className="section"><h2>Troškovi projekta</h2>
   <div style={{display:"flex",justifyContent:"flex-end",marginBottom:12}}><button type="button" className="light" onClick={exportExpenseReport}>Izvezi izvještaj / Spremi kao PDF</button></div>
   <div className="grid2" style={{marginBottom:16}}>
    <div className="panel"><small className="muted">Ukupno evidentirano</small><h2 style={{margin:"8px 0"}}>{formatEUR(expenses.reduce((sum,item)=>sum+Number(item.amount_eur||0),0))}</h2><small className="muted">{expenses.length} {expenses.length===1?"trošak":expenses.length<5?"troška":"troškova"}</small></div>
    <div className="panel"><small className="muted">{projectSummary?.remainingCents!==null&&projectSummary&&projectSummary.remainingCents<0?"Iznad početnog budžeta":"Preostalo od budžeta"}</small><h2 style={{margin:"8px 0"}}>{projectSummary&&projectSummary.remainingCents!==null?formatEUR(Math.abs(projectSummary.remainingCents)/100):project.budget_eur?formatEUR(Number(project.budget_eur)-expenses.reduce((sum,item)=>sum+Number(item.amount_eur||0),0)):"—"}</h2><small className="muted">{projectSummary?.budgetCents!=null||project.budget_eur?"U odnosu na početni budžet projekta":"Budžet nije zadan"}</small></div>
   </div>
   <CompactDetails label="Dodaj trošak ili pregledaj račune"><h3>Dodaj trošak</h3><p className="muted">Evidentiraj materijal, radove, opremu i ostale izdatke. Troškove vide članovi projekta.</p>
    <form className="form" onSubmit={addExpense}>
     <div className="grid2">
      <div className="field"><label>Kategorija</label><select value={expenseCategory} onChange={e=>setExpenseCategory(e.target.value)}><option value="materijal">Materijal</option><option value="radovi">Radovi</option><option value="oprema">Oprema</option><option value="prijevoz">Prijevoz</option><option value="ostalo">Ostalo</option></select></div>
      <div className="field"><label>Datum</label><input required type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)}/></div>
     </div>
     <div className="field"><label>Naziv troška</label><input required minLength={2} maxLength={120} value={expenseTitle} onChange={e=>setExpenseTitle(e.target.value)} placeholder="Npr. Keramičke pločice"/></div>
     <div className="grid2">
      <div className="field"><label htmlFor="expense-amount">Iznos (€)</label><input id="expense-amount" required type="text" inputMode="decimal" maxLength={14} value={expenseAmount} onChange={e=>{setExpenseAmount(e.target.value);setExpenseAmountIssue("");}} placeholder="0,00" aria-invalid={Boolean(expenseAmountIssue)} aria-describedby={expenseAmountIssue?"expense-amount-hint expense-amount-error":"expense-amount-hint"}/><small id="expense-amount-hint" className="muted">Koristi decimalni zarez ili točku, bez razdjelnika tisućica.</small>{expenseAmountIssue&&<p id="expense-amount-error" className="notice error" role="alert">{expenseAmountIssue}</p>}</div>
      <div className="field"><label>Trgovina / izvođač (opcionalno)</label><input maxLength={120} value={expenseVendor} onChange={e=>setExpenseVendor(e.target.value)} placeholder="Naziv dobavljača"/></div>
     </div>
     <div className="field"><label>Račun / potvrda (opcionalno)</label><input id="expense-receipt-input" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" onChange={e=>setReceiptFile(e.target.files?.[0]||null)}/><small className="muted">{receiptFile?receiptFile.name:"PDF ili slika, najviše 10 MB"}</small></div>
     <div className="field"><label>Napomena (opcionalno)</label><textarea rows={2} maxLength={1000} value={expenseNotes} onChange={e=>setExpenseNotes(e.target.value)} placeholder="Detalji, račun ili dogovor…"/></div>
     <button disabled={expenseBusy}>{expenseBusy?"Spremam…":"Spremi trošak"}</button>
    </form>
   <div className="list" style={{marginTop:16}}>{expenses.map(item=><article className="item" key={item.id}>
    <div style={{flex:1}}><strong>{item.title}</strong><p className="muted" style={{margin:"4px 0"}}>{({materijal:"Materijal",radovi:"Radovi",oprema:"Oprema",prijevoz:"Prijevoz",ostalo:"Ostalo"} as Record<string,string>)[item.category]||item.category} · {new Date(item.expense_date+"T12:00:00").toLocaleDateString("hr-HR")}{item.vendor?" · "+item.vendor:""}</p>{item.notes&&<p className="muted">{item.notes}</p>}{item.receipt_url&&<p><a href={item.receipt_url} target="_blank" rel="noreferrer">Otvori priloženi račun ↗</a></p>}<strong>{formatEUR(Number(item.amount_eur))}</strong></div>
    {item.created_by===profile?.id&&<button type="button" className="light" onClick={()=>deleteExpense(item.id)}>Obriši</button>}
   </article>)}{expenses.length===0&&<p className="muted">Još nema evidentiranih troškova.</p>}</div>
   </CompactDetails>
  </section>}
  <section className="section"><CompactDetails label={`Novosti i fotografije · ${updates.length} novosti, ${photos.length} fotografija`}>{client&&<div className="panel"><form className="form" onSubmit={postUpdate}>
   <div className="field"><label>Što je novo na projektu?</label><input required maxLength={120} value={note} onChange={e=>setNote(e.target.value)} placeholder="Npr. Završeni su pripremni radovi"/></div>
   <div className="field"><label>Fotografije s gradilišta (do 4, max 10 MB po fotografiji)</label><input id="project-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small className="muted">{files.length?files.map(f=>f.name).join(" · "):"JPG, PNG, WEBP ili HEIC"}</small></div>
   <button disabled={uploading}>{uploading?"Objavljujem…":"Objavi ažuriranje"}</button>
  </form></div>}
  <div className="list" style={{marginTop:16}}>{updates.map(u=><article className="panel" key={u.id}><strong>{u.title}</strong>{u.body&&<p>{u.body}</p>}<small className="muted">{new Date(u.created_at).toLocaleString("hr-HR")}</small>{(u.photo_paths||[]).length>0&&<div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))"}}>{photos.filter(photo=>(u.photo_paths||[]).includes(photo.path)).map(photo=><a href={photo.url} target="_blank" rel="noreferrer" key={photo.path}><img src={photo.url} alt={"Fotografija projekta: "+u.title} style={{width:"100%",height:180,objectFit:"cover",borderRadius:12}}/></a>)}</div>}</article>)}</div>
<div className="panel" style={{marginTop:16}}><h3>Usporedi prije i poslije</h3><p className="muted">Odaberi dvije fotografije iz galerije za usporedbu promjene prostora.</p><div className="grid2"><div className="field"><label>Prije</label><select value={beforePhoto} onChange={e=>setBeforePhoto(e.target.value)}><option value="">Odaberi fotografiju</option>{photos.map(photo=><option key={photo.path} value={photo.path}>{photo.title} · {new Date(photo.created_at).toLocaleDateString("hr-HR")}</option>)}</select></div><div className="field"><label>Poslije</label><select value={afterPhoto} onChange={e=>setAfterPhoto(e.target.value)}><option value="">Odaberi fotografiju</option>{photos.map(photo=><option key={photo.path} value={photo.path}>{photo.title} · {new Date(photo.created_at).toLocaleDateString("hr-HR")}</option>)}</select></div></div>{beforePhoto&&afterPhoto&&<div className="grid2"><div><strong>Prije</strong><img src={photos.find(p=>p.path===beforePhoto)?.url} alt="Prije renovacije" style={{width:"100%",height:260,objectFit:"cover",borderRadius:12,marginTop:8}}/></div><div><strong>Poslije</strong><img src={photos.find(p=>p.path===afterPhoto)?.url} alt="Poslije renovacije" style={{width:"100%",height:260,objectFit:"cover",borderRadius:12,marginTop:8}}/></div></div>}</div>
    {photos.length>0&&<div className="section"><h2>Fotografije projekta</h2><p className="muted">Fotografije su dostupne članovima ovog projekta.</p><div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))"}}>{photos.map(photo=><a href={photo.url} target="_blank" rel="noreferrer" key={photo.path}><img src={photo.url} alt={"Fotografija projekta: "+photo.title} style={{width:"100%",height:190,objectFit:"cover",borderRadius:14}}/><small className="muted">{photo.title}</small></a>)}</div></div>}
  </CompactDetails></section>
  {profile?.role==="contractor"&&project.status==="open"&&!ownQuote&&<section className="section"><div className="panel">{ownInterest?<><h2>Tvoj iskaz interesa</h2><p role="status">{({pending:"Iskaz je poslan i čeka odgovor klijenta.",accepted:"Klijent je prihvatio razgovor o projektu.",declined:"Klijent nije prihvatio iskaz interesa.",withdrawn:"Iskaz interesa je povučen."} as Record<string,string>)[ownInterest.status]||"Iskaz interesa već postoji."}</p><p className="muted">Iskaz interesa i formalna ponuda nisu ista stvar.</p></>:<><h2>Zainteresiran sam za ovaj posao</h2><p className="muted">Pošalji klijentu iskaz interesa i predloži kada možeš početi. Klijent vidi podatke projekta i odlučuje želi li nastaviti s tobom. Ovo nije prihvaćena ponuda niti ti daje pravo mijenjati projekt.</p><form className="form" onSubmit={expressInterest}><div className="grid2"><div className="field"><label>Mogući početak rada</label><input type="date" min={new Date().getFullYear()+"-"+String(new Date().getMonth()+1).padStart(2,"0")+"-"+String(new Date().getDate()).padStart(2,"0")} value={interestStart} onChange={e=>setInterestStart(e.target.value)}/></div><div className="field"><label>Procijenjeni završetak</label><input type="date" min={interestStart||new Date().getFullYear()+"-"+String(new Date().getMonth()+1).padStart(2,"0")+"-"+String(new Date().getDate()).padStart(2,"0")} value={interestEnd} onChange={e=>setInterestEnd(e.target.value)}/></div></div><div className="field"><label>Poruka klijentu</label><textarea rows={3} maxLength={1500} value={interestMessage} onChange={e=>setInterestMessage(e.target.value)} placeholder="Npr. Zainteresirani smo za izvođenje radova. Možemo doći na izmjeru…"/></div><button disabled={interestBusy}>{interestBusy?"Šaljem…":"Pošalji iskaz interesa"}</button></form></>}</div></section>}
  {client&&interests.length>0&&<section className="section" id="interesi"><h2>Izvođači zainteresirani za projekt</h2><div className="list">{interests.map(item=><article className="panel" key={item.id}><strong>{item.company_name}</strong><p className="muted">{item.proposed_start_date?"Predloženi početak: "+new Date(item.proposed_start_date+"T12:00:00").toLocaleDateString("hr-HR"):"Početak nije predložen"}{item.proposed_end_date?" · Završetak: "+new Date(item.proposed_end_date+"T12:00:00").toLocaleDateString("hr-HR"):""}</p>{item.message&&<p style={{whiteSpace:"pre-wrap"}}>{item.message}</p>}{item.status==="pending"?<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button disabled={interestBusy} onClick={()=>decideInterest(item.id,"accepted")}>Prihvati interes</button><button className="light" disabled={interestBusy} onClick={()=>decideInterest(item.id,"declined")}>Odbij</button></div>:<span className="pill">{item.status==="accepted"?"Prihvaćen interes":"Odbijen interes"}</span>}</article>)}</div></section>}
  {client&&quotes.length>0&&<section className="section"><CompactDetails label={`Sažetak ponuda u tablici (${quotes.length})`}><p className="muted">Usporedi ukupne iznose ponuda poslanih kroz RENOVU. Najniža cijena nije automatski najbolja — provjeri opseg, stavke, materijale, PDV, rokove i jamstvo.</p><div className="panel" style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr><th style={{textAlign:"left",padding:10}}>Izvođač</th><th style={{textAlign:"right",padding:10}}>Ukupno</th><th style={{textAlign:"left",padding:10}}>Status</th><th style={{textAlign:"left",padding:10}}>Detalji</th></tr></thead><tbody>{quotes.map(q=><tr key={q.id}><td style={{padding:10,borderTop:"1px solid var(--border,#ddd)"}}>{q.company_name}</td><td style={{padding:10,textAlign:"right",borderTop:"1px solid var(--border,#ddd)"}}><strong>{formatEUR(Number(q.total_eur))}</strong></td><td style={{padding:10,borderTop:"1px solid var(--border,#ddd)"}}>{q.status==="sent"?"Na čekanju":q.status==="accepted"?"Prihvaćena":q.status==="rejected"?"Odbijena":q.status}</td><td style={{padding:10,borderTop:"1px solid var(--border,#ddd)"}}>{q.description?.slice(0,180)||"Bez opisa"}</td></tr>)}</tbody></table></div></CompactDetails></section>}
  {client&&project.status!=="cancelled"&&quotes.some(q=>q.status==="accepted")&&<section className="section" id="zavrsetak"><h2>Završetak posla i recenzija</h2><div className="panel">
   {project.status!=="completed"?<><p className="muted">Kad izvođač završi dogovorene radove, označi projekt dovršenim. Nakon toga možeš ostaviti ocjenu i recenziju koja će biti prikazana na javnom profilu izvođača.</p><button type="button" onClick={markProjectCompleted}>Označi posao dovršenim</button></>:review?<><strong>Hvala na recenziji!</strong><p className="muted">Tvoja ocjena: {"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</p>{review.comment&&<p>{review.comment}</p>}</>:<form className="form" onSubmit={submitReview}><p>Kako si zadovoljan/na izvedenim radovima?</p><div className="field"><label>Ocjena</label><select value={reviewRating} onChange={e=>setReviewRating(e.target.value)}><option value="5">5 – Odlično</option><option value="4">4 – Vrlo dobro</option><option value="3">3 – Dobro</option><option value="2">2 – Loše</option><option value="1">1 – Vrlo loše</option></select></div><div className="field"><label>Recenzija (neobavezno)</label><textarea maxLength={1500} rows={4} value={reviewComment} onChange={e=>setReviewComment(e.target.value)} placeholder="Opiši iskustvo s izvođačem…"/></div><button disabled={reviewBusy}>{reviewBusy?"Objavljujem…":"Objavi recenziju"}</button></form>}
  </div></section>}
  <section className="section" id="razgovor" aria-labelledby="razgovor-naslov"><h2 id="razgovor-naslov">Razgovor</h2><div className="panel"><div className="list">{messages.map(m=><article className="item" key={m.id} style={{alignItems:"flex-start",background:m.sender_id===profile?.id?"#f1f5ed":"#fff",borderColor:m.sender_id===profile?.id?"#dce8d3":"var(--line)"}}><div style={{width:"100%",minWidth:0}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginBottom:7}}><strong>{m.sender_id===profile?.id?"Ti":profile?.role==="contractor"?"Klijent":"Izvođač"}</strong><small className="muted">{new Date(m.created_at).toLocaleString("hr-HR")}</small></div><p style={{margin:0,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{m.body}</p></div></article>)}</div>{canUseConversation?<form className="form" style={{marginTop:18}} onSubmit={postMessage}>{messages.length===0&&<p className="muted">Još nema spremljenih poruka.</p>}{profile?.role==="contractor"&&project.status==="open"&&!ownQuote&&<div><button type="button" className="light" disabled={messageBusy||!!msg.trim()} onClick={()=>{setMsg("Hvala na upitu! Trenutačno ne mogu preuzeti ovaj posao.");document.getElementById("project-message")?.focus();}}>Ne mogu preuzeti posao</button><p className="muted">Umetni predložak odgovora. Možeš ga urediti prije slanja.</p></div>}<div className="field"><label htmlFor="project-message">Poruka</label><textarea id="project-message" required maxLength={5000} value={msg} onChange={e=>setMsg(e.target.value)}/></div><button disabled={messageBusy||!msg.trim()}>{messageBusy?"Spremam…":"Pošalji poruku"}</button></form>:<p className="muted" style={{marginTop:14}}>Razgovor je dostupan klijentu i izvođačima koji su uključeni u projekt.</p>}</div></section>
 </div></main>;
}
