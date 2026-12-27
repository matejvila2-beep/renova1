import "server-only";

const phases = {
 facade: [
  ["survey","Potvrdi izmjeru fasade, obračun otvora i stanje podloge."],
  ["access","Dogovori pristup, zaštitu okoline i skelu."],
  ["scope","Uskladi izolaciju, završnu obradu, špalete i sokl."],
  ["finish","Ugovori što uključuju izvedba, završna zaštita i odvoz."],
  ["handover","Na primopredaji provjeri detalje oko otvora i dokumentaciju izvedbe."],
 ],
 roof: [
  ["survey","Dogovori pregled pokrova i stanja postojeće konstrukcije."],
  ["scope","Odvoji pokrov, konstrukciju, izolaciju i limariju u troškovniku."],
  ["access","Dogovori zaštitu objekta i pristup tijekom radova."],
  ["finish","Potvrdi tko ugovara odvoz i što se radi ako pregled otkrije dodatne radove."],
  ["handover","Prije primopredaje provjeri popis izvedenih radova, opšave i odvodnju."],
 ],
} as const;
const questions={
 quantity:"Koja se površina obračunava i kako se potvrđuje izmjera?",
 access:"Je li skela ili drugi pristup uključen, i tko snosi tu stavku?",
 extras:"Kako se unaprijed odobravaju nepredviđeni dodatni radovi?",
 edges:"Jesu li uključeni špalete, klupčice i obrada podnožja fasade?",
 drainage:"Jesu li u ponudi posebno navedeni oluci, opšavi i završni spojevi?",
} as const;
type Input={exterior:keyof typeof phases; completed:number; detailsKnown:boolean};
export function parseExteriorPlan(raw:unknown):Input|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(Object.keys(x).sort().join()!=="completed,detailsKnown,exterior"||(x.exterior!=="facade"&&x.exterior!=="roof")||
    typeof x.detailsKnown!=="boolean"||typeof x.completed!=="number"||!Number.isInteger(x.completed)||x.completed<0||x.completed>phases[x.exterior].length||
    (!x.detailsKnown&&x.completed>0))return null;
 return {exterior:x.exterior,completed:x.completed,detailsKnown:x.detailsKnown};
}
export function exteriorContext(input:Input){
 return {scenario:input.exterior,remaining:phases[input.exterior].slice(input.completed).map(([id])=>id),
  questionIds:[...(input.detailsKnown?[]:["quantity"]),"access","extras",input.exterior==="facade"?"edges":"drainage"]};
}
export function validateExteriorAdvice(raw:unknown,input:Input){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>,c=exteriorContext(input);
 if(Object.keys(x).sort().join()!=="order,questions"||!Array.isArray(x.order)||x.order.length!==c.remaining.length||
    !x.order.every((v,i)=>v===c.remaining[i])||!Array.isArray(x.questions)||!x.questions.length||x.questions.length>3||
    new Set(x.questions).size!==x.questions.length||!x.questions.every(id=>typeof id==="string"&&c.questionIds.includes(id))||
    (!input.detailsKnown&&!x.questions.includes("quantity")))return null;
 return {remaining:phases[input.exterior].slice(input.completed).map(([id,label])=>({id,label})),questions:x.questions.map(id=>questions[id as keyof typeof questions])};
}
