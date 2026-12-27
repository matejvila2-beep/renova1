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
