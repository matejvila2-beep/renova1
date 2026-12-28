import "server-only";
const presets=["bath-standard","bath-complex","tile-ready"] as const;
const available={
 "bath-standard":["scope","demolition","systems","waterproof","tiles","handover"],
 "bath-complex":["scope","demolition","systems","waterproof","tiles","handover"],
 "tile-ready":["surface","tiles","handover"],
} as const;
const labels:Record<string,string>={scope:"Potvrdi tlocrt, zaštitu prostora i opseg radova.",demolition:"Dogovori demontažu, odvoz i što se zadržava.",systems:"Zatraži stručni pregled priključaka prije zatvaranja.",waterproof:"Provjeri podlogu i kompatibilan sustav hidroizolacije.",surface:"Potvrdi ravnost, suhoću i spremnost podloge.",tiles:"Dogovori obuhvat polaganja, rezove, fuge i rubove.",handover:"Provjeri izvedbu i zatraži zapisnik primopredaje."};
const questions={coverage:"Što točno uključuje stavka rada, a što se plaća zasebno?",inspection:"Što treba pregledati prije narudžbe materijala?",extras:"Kako se odobravaju nepredviđeni dodatni radovi?"} as const;
type Input={preset:typeof presets[number];areaM2:number;completed:number};
export function parseClientPlan(raw:unknown):Input|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>,p=x.preset as Input["preset"];
 if(Object.keys(x).sort().join()!=="areaM2,completed,preset"||!presets.includes(p))return null;
 if(typeof x.areaM2!=="number"||!Number.isFinite(x.areaM2)||x.areaM2<4||x.areaM2>6||Math.abs(x.areaM2*100-Math.round(x.areaM2*100))>1e-8)return null;
 if(typeof x.completed!=="number"||!Number.isInteger(x.completed)||x.completed<0||x.completed>available[p].length)return null;
 return {preset:p,areaM2:x.areaM2,completed:x.completed};
}
export function planningContext(input:Input){
 return {scenario:input.preset,remaining:[...available[input.preset]].slice(input.completed),questionIds:Object.keys(questions)};
}
export function validatePlanningAdvice(raw:unknown,input:Input){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>, facts=planningContext(input),q=x.questions;
 if(Object.keys(x).sort().join()!=="order,questions"||!Array.isArray(x.order)||x.order.join()!==facts.remaining.join()||
 !Array.isArray(q)||q.length<1||q.length>3||new Set(q).size!==q.length||
 !q.every(id=>typeof id==="string"&&Object.hasOwn(questions,id)))return null;
 return {remaining:facts.remaining.map(id=>({id,label:labels[id]})),questions:q.map(id=>questions[id as keyof typeof questions])};
}
export async function selectPlanningAdvice(input:Input){
 // There is deliberately no external provider client, key, or configurable origin in this draft.
 const context=planningContext(input);
 const response=await fetch("http://127.0.0.1:18766/plan",{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify(context),signal:AbortSignal.timeout(2000),redirect:"error",cache:"no-store"});
 if(!response.ok||response.headers.get("content-length")===null||Number(response.headers.get("content-length"))>1024)return null;
 return validatePlanningAdvice(await response.json(),input);
}
