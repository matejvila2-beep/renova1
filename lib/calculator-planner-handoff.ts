import {readCalculatorQuantity} from "./calculator-planning";
import {maxEstimateLines} from "./calculator-session-estimate";

export const plannerHandoffKey="renova:calculator-to-planner:v1";
export const plannerHandoffHref="/privatni-planer?iz=kalkulator";
const plannerHandoffMaxAge=30*60*1000;
const noteLimit=5000;
type Line={label:string;unit:string;quantity:number};
export type PlannerHandoff={version:1;savedAt:number;region:string;lines:Line[]};
const plain=(value:string)=>value.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
const amount=new Intl.NumberFormat("hr-HR",{useGrouping:false,maximumFractionDigits:2});

export function plannerNote(draft:PlannerHandoff){
 const prefix=(draft.region==="Hrvatska"?"Odabrano područje: Hrvatska":"Odabrano područje: "+draft.region);
 const body=[prefix,"",...draft.lines.map(line=>"• "+line.label+" · "+amount.format(line.quantity)+" "+line.unit),"","Popis iz RENOVA kalkulatora. Bez cijena."].join("\n");
 return {title:"Popis radova iz kalkulatora",body};
}

export function parsePlannerHandoff(text:string|null,now=Date.now()):PlannerHandoff|null{
 if(!text||text.length>14000)return null;
 try{
  const v=JSON.parse(text) as Partial<PlannerHandoff>|null;
  if(!v||v.version!==1||typeof v.savedAt!=="number"||!Number.isSafeInteger(v.savedAt)||v.savedAt>now||now-v.savedAt>=plannerHandoffMaxAge||
     typeof v.region!=="string"||!plain(v.region)||v.region.length>80||!Array.isArray(v.lines)||!v.lines.length||v.lines.length>maxEstimateLines)return null;
  const lines:Line[]=[];
  for(const item of v.lines){
   if(!item||typeof item.label!=="string"||item.label.length>160||!plain(item.label)||typeof item.unit!=="string"||item.unit.length>32||
      !plain(item.unit)||typeof item.quantity!=="number"||readCalculatorQuantity(String(item.quantity),plain(item.unit))===null)return null;
   lines.push({label:plain(item.label),unit:plain(item.unit),quantity:item.quantity});
  }
  const clean:PlannerHandoff={version:1,savedAt:v.savedAt,region:plain(v.region),lines};
  return plannerNote(clean).body.length<=noteLimit?clean:null;
 }catch{return null;}
}

export function buildPlannerHandoff(region:string,estimate:{benchmark:{item_name:string;unit:string};quantity:number}[],now=Date.now()){
 if(!estimate.length||estimate.length>maxEstimateLines)return null;
 const lines=estimate.map(({benchmark,quantity})=>({label:benchmark.item_name,unit:benchmark.unit,quantity}));
 return parsePlannerHandoff(JSON.stringify({version:1,savedAt:now,region,lines}),now);
}
