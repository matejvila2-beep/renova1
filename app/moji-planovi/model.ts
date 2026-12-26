import {estimateCalculatorTiming,timingPresets,type TimingPreset} from "@/lib/calculator-planning";
import {parseProjectArea,parseProjectBudget} from "@/lib/project-form-numbers";

export const plansTable="diy_plans", entriesTable="diy_plan_entries";
export const planFields="id,title,area_m2,budget_eur,estimate_min_eur,estimate_max_eur,target_days,timing_scope,timing_unknowns";
export const entryFields="id,kind,title,body,is_done,expense_eur,expense_state";
export const entryKinds=["task","note","issue","expense"] as const;
export type EntryKind=typeof entryKinds[number];
export const names={task:"Zadaci",note:"Bilješke",issue:"Poteškoće",expense:"Troškovi"} as const;
export type Plan={id:string;title:string;area_m2:number|null;budget_eur:number|null;estimate_min_eur:number|null;estimate_max_eur:number|null;target_days:number|null;timing_scope:TimingPreset|null;timing_unknowns:boolean};
export type Stats={tasks_total:number;tasks_done:number;open_issues:number;paid_eur:number;booked_eur:number};
export type Entry={id:string;kind:EntryKind;title:string;body:string;is_done:boolean;expense_eur:number|null;expense_state:"booked"|"paid"|null};
export type PlanDraft={title:string;area:string;budget:string;estimateMin:string;estimateMax:string;target:string;scope:TimingPreset|"";unknowns:boolean};
export const blankPlan:PlanDraft={title:"",area:"",budget:"",estimateMin:"",estimateMax:"",target:"",scope:"",unknowns:false};
export const formatMoney=(n:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(n);
export const formatInput=(n:number|null)=>n===null?"":String(n).replace(".",",");
export const planDraft=(p:Plan):PlanDraft=>({title:p.title,area:formatInput(p.area_m2),budget:formatInput(p.budget_eur),estimateMin:formatInput(p.estimate_min_eur),estimateMax:formatInput(p.estimate_max_eur),target:formatInput(p.target_days),scope:p.timing_scope||"",unknowns:p.timing_unknowns});
export function durationEstimate(plan:Pick<Plan,"timing_scope"|"timing_unknowns"|"area_m2">){
 if(!plan.timing_scope||!(plan.timing_scope in timingPresets)||plan.area_m2===null)return null;
 const result=estimateCalculatorTiming(plan.timing_scope,String(plan.area_m2),plan.timing_unknowns);
 return result.kind==="range"?result.calendarDays:null;
}
export function validatePlan(d:PlanDraft){
 const title=d.title.trim();
 const area=d.area.trim()?parseProjectArea(d.area):null;
 if(title.length<1||title.length>120)return {error:"Upiši naziv do 120 znakova."} as const;
 if(d.area.trim()&&area===null)return {error:"Površina mora biti od 1 do 100.000 m², s najviše dvije decimale."} as const;
 if(d.target.trim()&&(!/^\d{1,4}$/.test(d.target.trim())||Number(d.target)<1||Number(d.target)>3650))return {error:"Željeno trajanje unesi kao cijeli broj od 1 do 3650 dana."} as const;
 const budget=parseProjectBudget(d.budget), min=parseProjectBudget(d.estimateMin), max=parseProjectBudget(d.estimateMax);
 if(budget.kind==="invalid"||min.kind==="invalid"||max.kind==="invalid")return {error:"Iznose upiši bez razdjelnika tisućica, uz zarez ili točku i najviše dvije decimale."} as const;
 if(min.kind!==max.kind||(min.kind==="amount"&&max.kind==="amount"&&max.amount<min.amount))return {error:"Za procjenu upiši oba iznosa, od nižeg do višeg, ili oba ostavi prazna."} as const;
 return {data:{title,area_m2:area,budget_eur:budget.kind==="amount"?budget.amount:null,estimate_min_eur:min.kind==="amount"?min.amount:null,estimate_max_eur:max.kind==="amount"?max.amount:null,target_days:d.target.trim()?Number(d.target):null,timing_scope:d.scope||null,timing_unknowns:Boolean(d.scope&&d.unknowns)}} as const;
}
export function planSignIn(path:string){return "/prijava?role=client&next="+encodeURIComponent(path);}
export const uuidPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
