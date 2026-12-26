import {parsePlannerHandoff, type PlannerHandoff} from "./calculator-planner-handoff";

export type CalculatorDestination="private"|"inquiry";
export type CalculatorTransfer={id:string;draft:PlannerHandoff};
const key=(mode:CalculatorDestination)=>"renova:calculator-to-project:v1:"+mode;
const token=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const amount=new Intl.NumberFormat("hr-HR",{useGrouping:false,maximumFractionDigits:2});

export function requestedTransfer(search:string){
 const params=new URLSearchParams(search), ids=params.getAll("prijenos");
 return params.get("iz")==="kalkulator"&&ids.length===1&&token.test(ids[0])?ids[0]:null;
}
export function transferHref(path:string,id:string){
 return path+"?"+new URLSearchParams({iz:"kalkulator",prijenos:id});
}
export function currentTransferPath(path:string){
 const id=requestedTransfer(location.search);
 return id?transferHref(path,id):path;
}
export function storeCalculatorTransfer(mode:CalculatorDestination,draft:PlannerHandoff){
 const id=crypto.randomUUID();
 sessionStorage.setItem(key(mode),JSON.stringify({id,draft}));
 return transferHref(mode==="private"?"/moji-planovi":"/novi-projekt",id);
}
export function readCalculatorTransfer(mode:CalculatorDestination,search=location.search):CalculatorTransfer|null{
 const id=requestedTransfer(search);
 if(!id)return null;
 try{
  const raw=sessionStorage.getItem(key(mode));
  if(!raw||raw.length>14200)return null;
  const parsed=JSON.parse(raw);
  if(!parsed||parsed.id!==id)return null;
  const draft=parsePlannerHandoff(JSON.stringify(parsed.draft));
  return draft?{id,draft}:null;
 }catch{return null;}
}
export function clearCalculatorTransfer(mode:CalculatorDestination,id:string){
 try{
  const raw=sessionStorage.getItem(key(mode));
  if(raw&&raw.length<=14200&&JSON.parse(raw)?.id===id)sessionStorage.removeItem(key(mode));
 }catch{/* The transfer expires in this tab even if storage is unavailable. */}
}
export const transferQuantity=(line:PlannerHandoff["lines"][number])=>amount.format(line.quantity)+" "+line.unit;
export function inquiryTransferText(draft:PlannerHandoff){
 return ["Radovi i količine iz kalkulatora:",...draft.lines.map(line=>"• "+line.label+" · "+transferQuantity(line))].join("\n");
}
export function appendInquiryTransfer(existing:string,draft:PlannerHandoff){
 const text=(existing.trimEnd()?existing.trimEnd()+"\n\n":"")+inquiryTransferText(draft);
 return text.length<=3000?text:null;
}
export function privateTransferRows(planId:string,draft:PlannerHandoff){
 return draft.lines.map(line=>({
  plan_id:planId,kind:"task" as const,title:Array.from(line.label).slice(0,120).join(""),
  body:"Količina: "+transferQuantity(line)+"\nStavka iz kalkulatora: "+line.label,
 }));
}
