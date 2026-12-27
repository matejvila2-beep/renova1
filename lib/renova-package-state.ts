export type RenovaRole="client"|"contractor";
export type RenovaPackageState="checking"|"free"|"paid"|"not_ready"|"unverified";
export type QuoteAllowance={used:number;limit:number;resetsAt:string};
export function resolveRenovaPackage(preview:boolean,entitled:unknown,error:unknown):RenovaPackageState{
 if(!preview)return "not_ready";
 if(error||typeof entitled!=="boolean")return "unverified";
 return entitled?"paid":"free";
}
export function readQuoteAllowance(value:unknown):QuoteAllowance|null{
 const row=Array.isArray(value)?(value.length===1?value[0]:null):value;
 if(!row||typeof row!=="object"||row.enabled!==true||
    !Number.isSafeInteger(row.used)||row.used<0||
    !Number.isSafeInteger(row.monthly_limit)||row.monthly_limit<1||
    typeof row.resets_at!=="string"||!Number.isFinite(Date.parse(row.resets_at)))return null;
 return {used:row.used,limit:row.monthly_limit,resetsAt:row.resets_at};
}
