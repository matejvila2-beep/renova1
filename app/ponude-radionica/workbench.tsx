"use client";
import {useRef,useState} from "react";
import {blank,readQuote,type Item} from "./quote";
import ContractorQuoteTemplates from "../projekt/[id]/contractor-quote-templates";

type Row=Item&{id:number};
const fields=[["name","Opis",120],["quantity","Količina",10],["unit","Jedinica",20],["unitPrice","Jedinična cijena (€)",10],["vatRate","Stopa PDV-a (%)",6]] as const;
export default function Workbench(){
 const [title,setTitle]=useState("Ponuda za radove"),[issuer,setIssuer]=useState(""),[client,setClient]=useState("");
 const [rows,setRows]=useState<Row[]>([{...blank,id:0}]),[note,setNote]=useState("");
 const index=useRef(1);
 const items=rows.map(({id,...item})=>item);
 const draft={title,issuer,client,items};
 function edit(id:number,key:keyof Item,value:string|boolean){setRows(rows=>rows.map(r=>r.id===id?{...r,[key]:value}:r));}
 const templateDraft=items.map(item=>({...item,category:"radovi"}));
 let canSaveTemplate=true;
 try{readQuote({...draft,title:"Predložak",issuer:"Izvođač",client:""});}catch{canSaveTemplate=false;}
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
  <div style={{display:"flex",gap:12,flexWrap:"wrap"}}><button type="button" className="light" disabled={rows.length>=12} onClick={()=>{const id=index.current++;setRows(rows=>[...rows,{...blank,id}]);}}>Dodaj stavku</button><button type="submit">Prikaz za ispis ↗</button></div>
  <p role="status">{note}</p>
 </form>;
}
