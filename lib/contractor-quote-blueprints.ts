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
