import {readCalculatorQuantity} from "./calculator-planning";

export const estimateSessionKey="renova:calculator-estimate:v1";
export const maxEstimateLines=40;
const maxAge=24*60*60*1000;
const maxLength=8192;

export type SavedEstimate={version:1;savedAt:number;region:string;lines:{id:string;quantity:number}[]};
const idPattern=/^[A-Za-z0-9_-]{1,64}$/;

export function parseSavedEstimate(text:string|null,now=Date.now()):SavedEstimate|null{
 if(!text||text.length>maxLength)return null;
 try{
  const v=JSON.parse(text) as Partial<SavedEstimate>|null;
  if(!v||v.version!==1||typeof v.savedAt!=="number"||!Number.isSafeInteger(v.savedAt)||v.savedAt>now||now-v.savedAt>=maxAge||
     typeof v.region!=="string"||!v.region.trim()||v.region.length>80||!Array.isArray(v.lines)||!v.lines.length||v.lines.length>maxEstimateLines)return null;
  const lines:SavedEstimate["lines"]=[];
  for(const line of v.lines){
   if(!line||typeof line.id!=="string"||!idPattern.test(line.id)||typeof line.quantity!=="number"||readCalculatorQuantity(String(line.quantity),"m²")===null)return null;
   lines.push({id:line.id,quantity:line.quantity});
  }
  return {version:1,savedAt:v.savedAt,region:v.region,lines};
 }catch{return null;}
}

export function matchSavedEstimate<T extends {id:string;unit:string}>(draft:SavedEstimate,catalog:T[]){
 const byId=new Map(catalog.map(row=>[row.id,row]));
 const lines:{benchmark:T;quantity:number}[]=[];
 let missing=0;
 for(const {id,quantity} of draft.lines){
  const benchmark=byId.get(id);
  if(!benchmark||readCalculatorQuantity(String(quantity),benchmark.unit)===null){missing++;continue;}
  lines.push({benchmark,quantity});
 }
 return {lines,missing};
}
