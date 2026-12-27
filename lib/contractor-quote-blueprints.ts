import {contractorTemplates,type Template} from "./contractor-workshop-preview";
export type QuoteBlueprintLine={name:string;unit:string};
export function getQuoteBlueprint(template:unknown,available:unknown):QuoteBlueprintLine[]|null {
 if(typeof template!=="string"||!Object.hasOwn(contractorTemplates,template)||typeof available!=="number"||!Number.isInteger(available)||available<1||available>12)return null;
 const templateRows=contractorTemplates[template as Template].rows;
 return templateRows.length<=available?templateRows.map(row=>({name:row.label,unit:row.unit})):null;
}
export function hasTestQuoteBlueprints(preview:unknown,db:unknown,role:unknown,entitlement:unknown) {
 return preview==="true"&&db==="https://llpmfoudzefuxzowfaps.supabase.co"&&role==="contractor"&&entitlement===true;
}

export type QuoteDraftLine={key:string;name:string;quantity:string;unit:string;unitPrice:string;category:string;vatRate:string;priceIncludesVat:boolean};
export const hasQuoteInput=(item:QuoteDraftLine)=>Boolean(item.name.trim()||item.unitPrice.trim()||item.quantity!=="1"||item.unit!=="kom"||item.category!=="radovi"||item.vatRate!=="25"||!item.priceIncludesVat);
export function appendQuoteBlueprint(current:QuoteDraftLine[],lines:readonly QuoteBlueprintLine[],makeKey:()=>string):QuoteDraftLine[] {
 if (!lines.length) return current;
 const kept=current.filter(hasQuoteInput);
 if (kept.length+lines.length>12) return current;
 return [...kept,...lines.map(({name,unit})=>({key:makeKey(),name,unit,quantity:"",unitPrice:"",category:"radovi",vatRate:"",priceIncludesVat:true}))];
}
