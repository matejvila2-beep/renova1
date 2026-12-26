"use client";
import {useRef,useState} from "react";
import {blank,readQuote,type Item} from "./quote";
import {trades,type Trade} from "./ai-quote";
import ContractorQuoteTemplates from "../projekt/[id]/contractor-quote-templates";

type Row=Item&{id:number};
const fields=[["name","Opis",120],["quantity","Količina",10],["unit","Jedinica",20],["unitPrice","Jedinična cijena (€)",10],["vatRate","Stopa PDV-a (%)",6]] as const;
export default function Workbench({aiMode=null}:{aiMode?:"local"|"preview"|null}){
 const [title,setTitle]=useState("Ponuda za radove"),[issuer,setIssuer]=useState(""),[client,setClient]=useState("");
 const [rows,setRows]=useState<Row[]>([{...blank,id:0}]),[note,setNote]=useState("");
 const [quoteNote,setQuoteNote]=useState(""),[suggestion,setSuggestion]=useState("");
 const [trade,setTrade]=useState<Trade>("keramika"),[materials,setMaterials]=useState<"confirmed"|"open">("open");
 const [aiMessage,setAiMessage]=useState(""),[aiBusy,setAiBusy]=useState(false);
 const index=useRef(1);
 const items=rows.map(({id,...item})=>item);
 const draft={title,issuer,client,items,notes:quoteNote};
 function edit(id:number,key:keyof Item,value:string|boolean){setRows(rows=>rows.map(r=>r.id===id?{...r,[key]:value}:r));}
 const templateDraft=items.map(item=>({...item,category:"radovi"}));
 let canSaveTemplate=true;
 try{readQuote({...draft,title:"Predložak",issuer:"Izvođač",client:""});}catch{canSaveTemplate=false;}
 async function suggest(){
  if(!aiMode||aiBusy||!canSaveTemplate)return;
  setAiBusy(true);setSuggestion("");setAiMessage("");
  try{
   const r=await fetch("/api/pro/quote-ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({trade,materials}),cache:"no-store"});
   const data=await r.json();
   if(!r.ok||typeof data.draft!=="string"||data.draft.length>900){
    setAiMessage(typeof data.error==="string"?data.error:"Nacrt nije dostupan. Možeš nastaviti ručno.");return;
   }
   setSuggestion(data.draft);setAiMessage("Prijedlog je spreman za pregled. U ponudu dolazi tek ako ga dodaš.");
  }catch{setAiMessage("Nacrt nije dostupan. Možeš nastaviti ručno.");}finally{setAiBusy(false);}
 }
 function useSuggestion(){
  if(!suggestion||quoteNote.includes(suggestion))return;
  const combined=[quoteNote.trimEnd(),suggestion].filter(Boolean).join("\n\n");
  if(combined.length>900){setAiMessage("U postojećoj napomeni nema dovoljno mjesta. Skrati unos ili kopiraj samo željeni dio prijedloga.");return;}
  setQuoteNote(combined);setSuggestion("");setAiMessage("Prijedlog je dodan u napomenu za ispis. Možeš ga urediti.");
 }
 function append(data:Item[]){
  const added=data.map(({name,quantity,unit,unitPrice,vatRate,priceIncludesVat})=>({name,quantity,unit,unitPrice,vatRate,priceIncludesVat,id:index.current++}));
  setRows(current=>{
   if(current.length===1&&!current[0].name.trim()&&!current[0].unitPrice)return added;
   return current.length+added.length<=12?[...current,...added]:current;
  });
 }
 return <form className="form" method="post" action="/api/pro/quote-print" target="_blank" rel="noopener" onSubmit={e=>{try{readQuote(draft);setNote("Prikaz za ispis otvara se u novoj kartici.");}catch(e2){e.preventDefault();setNote(e2 instanceof Error?e2.message+". Provjeri unesene podatke i pokušaj ponovno.":"Provjeri unesene podatke.");}}}>
  <input type="hidden" name="quote" value={JSON.stringify(draft)}/>
  <div className="panel"><div className="grid3">
   <label>Naziv ponude <input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <label>Ponuditelj <input required maxLength={100} value={issuer} onChange={e=>setIssuer(e.target.value)}/></label>
   <label>Klijent (neobavezno) <input maxLength={100} value={client} onChange={e=>setClient(e.target.value)}/></label>
  </div></div>
  <ContractorQuoteTemplates draft={templateDraft} canSave={canSaveTemplate} append={append}/>
  {rows.map((r,i)=><fieldset key={r.id} className="panel" style={{minWidth:0}}><legend>Stavka {i+1}</legend><div className="grid3">{fields.filter(([key])=>key!=="vatRate"||!r.priceIncludesVat).map(([key,label,max])=><label key={key}>{label} <input required inputMode={key==="name"||key==="unit"?"text":"decimal"} maxLength={max} value={r[key]} onChange={e=>edit(r.id,key,e.target.value)}/></label>)}</div><p><label><input type="checkbox" checked={r.priceIncludesVat} onChange={e=>edit(r.id,"priceIncludesVat",e.target.checked)}/> U cijeni je konačni iznos (bez dodatnog PDV-a)</label></p><button type="button" className="light" disabled={rows.length===1} onClick={()=>setRows(rows=>rows.filter(item=>item.id!==r.id))}>Ukloni stavku {i+1}</button></fieldset>)}
  <p>{rows.length}/12 stavki</p>
  {aiMode&&<details className="panel" style={{padding:"0 14px"}}>
   <summary style={{cursor:"pointer",minHeight:44,padding:"11px 0",fontWeight:750}}>AI pomoć za napomenu · Pro</summary>
   <div style={{display:"grid",gap:10,paddingBottom:14}}>
    <p className="muted" style={{margin:0}}>{aiMode==="local"?"Izolirani test sa simuliranim odgovorom. ":"Ograničeni probni pristup. "}AI predlaže što provjeriti na temelju vrste radova i dogovora o materijalu. Ne prima nazive, podatke klijenta, količine ni cijene i ne šalje ponudu.</p>
    <div className="grid2">
     <label>Vrsta radova <select disabled={aiBusy} value={trade} onChange={e=>{setTrade(e.target.value as Trade);setSuggestion("");setAiMessage("");}}>{Object.entries(trades).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>Nabava materijala <select disabled={aiBusy} value={materials} onChange={e=>{setMaterials(e.target.value as "open"|"confirmed");setSuggestion("");setAiMessage("");}}><option value="open">Još nije dogovorena</option><option value="confirmed">Dogovorena po stavkama</option></select></label>
    </div>
    {!canSaveTemplate&&<p className="muted" style={{margin:0}}>Najprije popuni barem jednu stavku za ponudu.</p>}
    <div><button type="button" className="light" disabled={aiBusy||!canSaveTemplate} onClick={()=>void suggest()}>{aiBusy?"Pripremam…":"Predloži napomenu"}</button></div>
    {aiMessage&&<p role="status" style={{margin:0}}>{aiMessage}</p>}
    {suggestion&&<div className="notice"><label>Predložena napomena<textarea value={suggestion} readOnly rows={6}/></label><button type="button" className="light" onClick={useSuggestion}>Dodaj u napomenu</button></div>}
    <label>Moja napomena za ispis<textarea rows={5} value={quoteNote} maxLength={900} onChange={e=>setQuoteNote(e.target.value)}/></label>
   </div>
  </details>}
  <div style={{display:"flex",gap:12,flexWrap:"wrap"}}><button type="button" className="light" disabled={rows.length>=12} onClick={()=>{const id=index.current++;setRows(rows=>[...rows,{...blank,id}]);}}>Dodaj stavku</button><button type="submit">Prikaz za ispis ↗</button></div>
  <p role="status">{note}</p>
 </form>;
}
