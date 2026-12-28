"use client";
import {useRef,useState} from "react";
import {blank,readQuote,type Item} from "./quote";

type Template={id:string;title:string;items:unknown};
type Row=Item&{id:number};
const fields=[["name","Opis",120],["quantity","Količina",10],["unit","Jedinica",20],["unitPrice","Jedinična cijena (€)",10],["vatRate","Stopa PDV-a (%)",6]] as const;
function isItem(value:unknown):value is Item{
 if(!value||typeof value!=="object")return false;
 const v=value as Record<string,unknown>;
 return fields.every(([key,,max])=>typeof v[key]==="string"&&v[key].length<=max)&&typeof v.priceIncludesVat==="boolean";
}
export default function Workbench({templates}:{templates:Template[]}){
 const [title,setTitle]=useState("Ponuda za radove"),[issuer,setIssuer]=useState(""),[client,setClient]=useState("");
 const [rows,setRows]=useState<Row[]>([{...blank,id:0}]),[selected,setSelected]=useState(""),[note,setNote]=useState("");
 const index=useRef(1);
 const items=rows.map(({id,...item})=>item);
 const draft={title,issuer,client,items};
 function edit(id:number,key:keyof Item,value:string|boolean){setRows(rows=>rows.map(r=>r.id===id?{...r,[key]:value}:r));}
 function append(){
  const data=templates.find(t=>t.id===selected)?.items;
  if(!Array.isArray(data)||!data.length||!data.every(isItem)){setNote("Predložak nije u ispravnom formatu.");return;}
  if(rows.length-(rows.length===1&&!rows[0].name&&!rows[0].unitPrice?1:0)+data.length>12){setNote("Najviše 12 stavki. Prvo ukloni stavke koje više ne trebaš.");return;}
  const added=data.map(item=>({...item,id:index.current++}));
  setRows(rows=>rows.length===1&&!rows[0].name&&!rows[0].unitPrice?added:[...rows,...added]);setNote("Stavke iz predloška su dodane.");
 }
 return <form className="form" method="post" action="/api/pro/quote-print" target="_blank" rel="noopener" onSubmit={e=>{try{readQuote(draft);setNote("Prikaz za ispis otvara se u novoj kartici.");}catch(e2){e.preventDefault();setNote(e2 instanceof Error?e2.message+". Provjeri unesene podatke i pokušaj ponovno.":"Provjeri unesene podatke.");}}}>
  <input type="hidden" name="quote" value={JSON.stringify(draft)}/>
  <div className="panel"><div className="grid3">
   <label>Naziv ponude <input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <label>Ponuditelj <input required maxLength={100} value={issuer} onChange={e=>setIssuer(e.target.value)}/></label>
   <label>Klijent (neobavezno) <input maxLength={100} value={client} onChange={e=>setClient(e.target.value)}/></label>
  </div></div>
  {templates.length>0&&<div className="panel"><label>Predložak stavki <select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Odaberi predložak</option>{templates.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label> <button type="button" className="light" onClick={append} disabled={!selected}>Dodaj iz predloška</button></div>}
  {rows.map((r,i)=><fieldset key={r.id} className="panel" style={{minWidth:0}}><legend>Stavka {i+1}</legend><div className="grid3">{fields.filter(([key])=>key!=="vatRate"||!r.priceIncludesVat).map(([key,label,max])=><label key={key}>{label} <input required inputMode={key==="name"||key==="unit"?"text":"decimal"} maxLength={max} value={r[key]} onChange={e=>edit(r.id,key,e.target.value)}/></label>)}</div><p><label><input type="checkbox" checked={r.priceIncludesVat} onChange={e=>edit(r.id,"priceIncludesVat",e.target.checked)}/> U cijeni je konačni iznos (bez dodatnog PDV-a)</label></p><button type="button" className="light" disabled={rows.length===1} onClick={()=>setRows(rows=>rows.filter(item=>item.id!==r.id))}>Ukloni stavku {i+1}</button></fieldset>)}
  <p>{rows.length}/12 stavki</p>
  <div style={{display:"flex",gap:12,flexWrap:"wrap"}}><button type="button" className="light" disabled={rows.length>=12} onClick={()=>{const id=index.current++;setRows(rows=>[...rows,{...blank,id}]);}}>Dodaj stavku</button><button type="submit">Prikaz za ispis ↗</button></div>
  <p role="status">{note}</p>
 </form>;
}
