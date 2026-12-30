export const MAJOR=["Osijek","Zagreb","Split","Rijeka"] as const;
export const VIEWS=["overview","clients","contractors","operations","prices","plans"] as const;
export type View=typeof VIEWS[number]; export type Role="client"|"contractor";
export type Params=Record<string,string|string[]|undefined>;
export type Filters={view:View;days:number|null;city:string;query:string;company:string;plan:"all"|"free"|"pro"|"premium";page:number};
const first=(v:string|string[]|undefined)=>typeof v==="string"?v:"";
export const clean=(v:string)=>v.trim().replace(/[^\p{L}\p{N}\s.'-]/gu,"").slice(0,80).trim();
export function parse(p:Params):Filters{
 const d=first(p.days),plan=first(p.plan);return {view:VIEWS.find(v=>v===first(p.view))??"overview",days:[7,30,90].includes(Number(d))?Number(d):null,city:clean(first(p.city)),query:clean(first(p.q)),company:clean(first(p.company)),plan:plan==="free"||plan==="pro"||plan==="premium"?plan:"all",page:Math.max(1,Math.min(500,parseInt(first(p.page),10)||1))};
}
export function href(f:Filters,page=f.page){const p=new URLSearchParams({view:f.view,days:f.days===null?"all":String(f.days)});if(f.city)p.set("city",f.city);if(f.query)p.set("q",f.query);if(f.company)p.set("company",f.company);if(f.plan!=="all")p.set("plan",f.plan);if(page>1)p.set("page",String(page));return "/admin?"+p;}
export const num=(x:number|null|undefined)=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("hr-HR"):"Nedostupno";
export const date=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString("hr-HR",{timeZone:"Europe/Zagreb"}):"Nije evidentirano";
export const rel=<T,>(v:T|T[]|null|undefined):T|null=>Array.isArray(v)?v[0]??null:v??null;
export type Sub={plan:string|null;status:string|null;billing_interval:string|null;current_period_end:string|null};
export type Company={company_name:string|null;services:string[]|null;service_areas:string[]|null;created_at:string|null};
export type Profile={id:string;role:Role;full_name:string|null;city:string|null;created_at:string;contractor_subscriptions?:Sub|Sub[]|null;contractor_profiles?:Company|Company[]|null};
export function plan(row:Profile){if(row.role==="client")return {label:"Free dostupan",detail:"Individualni Client Premium status nije evidentiran.",kind:"unknown"};const s=rel(row.contractor_subscriptions);if(!s)return {label:"Nije evidentiran",detail:"Nema čitljivog zapisa pretplate.",kind:"unknown"};if(s.plan==="free"&&s.status==="free")return {label:"Free",detail:"Evidentirani besplatni paket.",kind:"free"};if(s.plan==="pro"&&s.status==="active")return {label:"Pro · aktivan zapis",detail:"Status zapisa, nije dokaz naplate.",kind:"paid"};return {label:(s.plan??"Paket nepoznat")+" · "+(s.status??"status nepoznat"),detail:"Naslijeđeni ili drugi status; naplata nije potvrđena.",kind:"unknown"};}
export const rate=(a:number|null,r:number|null)=>a===null||r===null||a+r===0?null:Math.round(1000*a/(a+r))/10;
export type PriceRow={category:string;item_name:string;unit:string;region:string;source_url:string|null;observed_on:string|null;verified_at:string|null;valid_until:string|null;is_active:boolean};
export function coverage(rows:PriceRow[]|null,total:number|null,city:string){if(!rows||total!==rows.length)return null;const local=rows.filter(x=>x.region===city);return {raw:local.length,items:new Set(local.map(x=>JSON.stringify([x.category,x.item_name,x.unit]))).size,urls:new Set(local.flatMap(x=>x.source_url?[x.source_url]:[])).size,dated:local.filter(x=>x.verified_at).length,latest:local.map(x=>x.observed_on).filter((x):x is string=>!!x).sort().at(-1)??null};}
export const uuid=(x:string)=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
