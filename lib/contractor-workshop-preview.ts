import {toCents} from "./osijek-quote-compare";
export const contractorTemplates={
 bathroom:{label:"Keramika u kupaonici", rows:[
  {id:"prep",label:"Priprema podloge",unit:"m²",quantity:"6",rate:"14,00"},
  {id:"tiles",label:"Polaganje pločica",unit:"m²",quantity:"6",rate:"32,00"},
  {id:"grout",label:"Fugiranje",unit:"m²",quantity:"6",rate:"8,00"},
 ]},
 flooring:{label:"Postavljanje poda", rows:[
  {id:"level",label:"Priprema i niveliranje",unit:"m²",quantity:"18",rate:"12,00"},
  {id:"floor",label:"Postavljanje obloge",unit:"m²",quantity:"18",rate:"24,00"},
  {id:"trim",label:"Ugradnja završnih letvica",unit:"m",quantity:"12",rate:"7,00"},
 ]},
} as const;
export type Template=keyof typeof contractorTemplates;
export type DraftLine={id:string;label:string;unit:string;quantity:string;rate:string};
export function createLocalDraft(id:Template):DraftLine[]{return contractorTemplates[id].rows.map(row=>({...row}));}
export function lineCents(line:DraftLine):number|null{
 const qty=toCents(line.quantity),rate=toCents(line.rate);
 if(qty===null||qty<1||qty>99999||rate===null||rate>99999999)return null;
 return Math.floor((qty*rate+50)/100);
}
export function totalCents(rows:readonly DraftLine[]):number|null{
 const values=rows.map(lineCents);
 return rows.length&&values.every(x=>x!==null)?values.reduce<number>((sum,value)=>sum+(value??0),0):null;
}

const draftVersion=1;
export const workshopStorageKey="renova-demo-quote-copy-v1";
export type LocalWorkshopCopy={template:Template;rows:DraftLine[]};
export function writeWorkshopCopy(template:Template,rows:DraftLine[]):string|null{
 if(totalCents(rows)===null)return null;
 const encoded=JSON.stringify({version:draftVersion,template,lines:rows.map(x=>({id:x.id,quantity:x.quantity,rate:x.rate}))});
 return readWorkshopCopy(encoded)?encoded:null;
}
export function readWorkshopCopy(raw:unknown):LocalWorkshopCopy|null{
 if(typeof raw!=="string"||raw.length>2000)return null;
 try{
  const x:unknown=JSON.parse(raw);
  if(!x||typeof x!=="object"||Array.isArray(x))return null;
  const {version,template,lines}=x as {version?:unknown;template?:unknown;lines?:unknown};
  if(version!==draftVersion||typeof template!=="string"||!Object.hasOwn(contractorTemplates,template)||!Array.isArray(lines))return null;
  const id=template as Template, originals=createLocalDraft(id);
  if(lines.length!==originals.length)return null;
  const rows=originals.map((o,i)=>{
   const item=lines[i];
   if(!item||item.id!==o.id||typeof item.quantity!=="string"||typeof item.rate!=="string")throw new Error("invalid local copy");
   return {...o,quantity:item.quantity,rate:item.rate};
  });
  return totalCents(rows)===null?null:{template:id,rows};
 }catch{return null;}
}
