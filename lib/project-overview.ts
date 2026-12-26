type MoneyValue=number|string|null|undefined;
export type OverviewTask={planned_start:string|null;planned_end:string|null;estimated_cost_eur:MoneyValue};

export function overviewCents(value:MoneyValue):number|null{
 if(typeof value==="string"&&!/^\d{1,9}(?:\.\d{1,2})?$/.test(value))return null;
 if(typeof value!=="string"&&typeof value!=="number")return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0&&n<=100_000_000?Math.round(n*100):null;
}
function dateKey(day:string|null){
 if(!day||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
 const at=Date.parse(day+"T00:00:00Z");
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===day?at:null;
}
export function summarizeProject(budget:MoneyValue,tasks:OverviewTask[],expenses:{amount_eur:MoneyValue}[],quotes:{status:string;total_eur:MoneyValue}[]){
 const budgetCents=overviewCents(budget);
 const plan=tasks.map(t=>overviewCents(t.estimated_cost_eur)).filter((v):v is number=>v!==null&&v>0);
 const accepted=quotes.filter(q=>q.status==="accepted");
 const actualCents=expenses.reduce((sum,x)=>sum+(overviewCents(x.amount_eur)??0),0);
 const spans=tasks.flatMap(({planned_start,planned_end})=>{
  const start=dateKey(planned_start),end=dateKey(planned_end);
  return start===null||end===null||start>end?[]:[{start,end}];
 });
 const first=spans.reduce((min,x)=>Math.min(min,x.start),Infinity);
 const last=spans.reduce((max,x)=>Math.max(max,x.end),-Infinity);
 return {
  budgetCents,plannedCents:plan.length?plan.reduce((sum,x)=>sum+x,0):null,plannedCount:plan.length,
  taskCount:tasks.length,actualCents,expenseCount:expenses.length,
  remainingCents:budgetCents===null?null:budgetCents-actualCents,
  acceptedCents:accepted.length===1?overviewCents(accepted[0].total_eur):null,
  hasMultipleAccepted:accepted.length>1,
  span:spans.length?{first:new Date(first).toISOString().slice(0,10),last:new Date(last).toISOString().slice(0,10),
   days:Math.round((last-first)/86400000)+1,count:spans.length}:null,
 };
}
