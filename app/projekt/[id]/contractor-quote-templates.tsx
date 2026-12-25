"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";

type TemplateItem={name:string;quantity:string;unit:string;unitPrice:string;category:string;vatRate:string;priceIncludesVat:boolean};
type TemplateSummary={id:string;title:string};
function isTemplateItem(value:unknown):value is TemplateItem{
 if(value===null||typeof value!=="object")return false;
 const row=value as Record<string,unknown>;
 return ["name","quantity","unit","unitPrice","category","vatRate"].every(key=>typeof row[key]==="string")&&typeof row.priceIncludesVat==="boolean";
}

export default function ContractorQuoteTemplates({draft,canSave,append}:{draft:TemplateItem[];canSave:boolean;append:(items:TemplateItem[])=>void}){
 const [access,setAccess]=useState<"checking"|"free"|"pro">("checking");
 const [templates,setTemplates]=useState<TemplateSummary[]>([]);
 const [selected,setSelected]=useState("");
 const [name,setName]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
  let stopped=false;
  async function load(){
   try{
    const db=createClient();
    const {data:allowed,error}=await db.rpc("has_contractor_pro");
    if(stopped||error||typeof allowed!=="boolean")return;
    if(!allowed){setAccess("free");return;}
    const {data,error:listError}=await db.from("contractor_quote_templates").select("id,title").order("created_at",{ascending:false}).limit(50);
    if(stopped||listError)return;
    setTemplates((data||[]) as TemplateSummary[]);
    setAccess("pro");
   }catch{/* Leave the free composer available if the Pro feature is unavailable. */}
  }
  void load();return()=>{stopped=true;};
 },[]);
 async function save(){
  if(!canSave||!name.trim()||busy)return;
  setBusy(true);setMessage("");
  try{
   const {data,error}=await createClient().from("contractor_quote_templates").insert({title:name.trim(),items:draft}).select("id,title").single();
   if(error||!data)throw Error();
   setTemplates(current=>[data as TemplateSummary,...current].slice(0,50));setSelected(data.id);setName("");setMessage("Privatni predložak je spremljen.");
  }catch{setMessage("Predložak nije spremljen. Provjeri je li RENOVA Pro aktivan i pokušaj ponovno.");}
  finally{setBusy(false);}
 }
 async function apply(){
  if(!selected||busy)return;
  setBusy(true);setMessage("");
  try{
   const {data,error}=await createClient().from("contractor_quote_templates").select("items").eq("id",selected).maybeSingle();
   if(error||!data||!Array.isArray(data.items)||!data.items.every(isTemplateItem))throw Error();
   const existingCount=draft.length===1&&!draft[0].name.trim()&&!draft[0].unitPrice?0:draft.length;
   if(existingCount+data.items.length>12){
    setMessage("Ponuda može imati najviše 12 stavki. Prvo ukloni stavke koje ti ne trebaju.");return;
   }
   append(data.items as TemplateItem[]);
   setMessage("Stavke predloška su dodane. Provjeri količine, cijene i PDV prije slanja.");
  }catch{setMessage("Predložak nije dostupan. Provjeri je li RENOVA Pro aktivan.");}
  finally{setBusy(false);}
 }
 async function remove(){
  if(!selected||busy)return;
  const title=templates.find(item=>item.id===selected)?.title;
  if(!title||!window.confirm("Trajno obrisati predložak „"+title+"”? Stavke iz trenutačne ponude ostat će nepromijenjene."))return;
  setBusy(true);setMessage("");
  try{
   const {data,error}=await createClient().rpc("delete_contractor_quote_template",{template_id:selected});
   if(error||data!==true)throw Error();
   setTemplates(current=>current.filter(item=>item.id!==selected));setSelected("");setMessage("Predložak je obrisan.");
  }catch{setMessage("Predložak nije obrisan. Pokušaj ponovno.");}
  finally{setBusy(false);}
 }
 if(access==="checking")return null;
 if(access==="free")return <aside className="panel" style={{marginBottom:16}} aria-label="Opcija RENOVA Pro">
  <strong>Često šalješ slične ponude?</strong>
  <p className="muted" style={{margin:"6px 0"}}>Pro predlošci pamte stavke za idući put. Ovu ponudu možeš sastaviti i poslati ručno bez pretplate.</p>
  <Link href="/pretplata#primjer-predloska">Pogledaj primjer predloška ↗</Link>
 </aside>;
 return <section className="panel" aria-labelledby="quote-template-title" style={{marginBottom:16}}>
  <span className="eyebrow">RENOVA Pro</span>
  <h3 id="quote-template-title">Moji predlošci ponuda</h3>
  <p className="muted">Spremi stavke, količine i cijene za ponovnu upotrebu. Predložak je privatan i ne šalje ponudu klijentu.</p>
  <div className="grid2" style={{gap:12,alignItems:"end"}}>
   <div className="field"><label htmlFor="saved-quote-template">Spremljeni predložak</label><select id="saved-quote-template" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Odaberi predložak</option>{templates.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select><button className="light" type="button" disabled={!selected||busy} onClick={apply}>Dodaj stavke u ponudu</button><button className="light" type="button" disabled={!selected||busy} onClick={remove}>Obriši odabrani predložak</button></div>
   <div className="field"><label htmlFor="new-quote-template">Naziv novog predloška</label><input id="new-quote-template" maxLength={70} value={name} onChange={e=>setName(e.target.value)} placeholder="Npr. Osnovna adaptacija kupaonice"/><button className="light" type="button" disabled={!canSave||!name.trim()||busy} onClick={save}>Spremi trenutačne stavke</button></div>
  </div>
  {message&&<p role="status">{message}</p>}
 </section>;
}
