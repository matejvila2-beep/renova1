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

export function describeQuoteAllowance(allowance:QuoteAllowance):string{
 const remaining=Math.max(0,allowance.limit-allowance.used);
 if(remaining===0)return "Mjesečni limit je dosegnut.";
 if(remaining===1)return "Ostala je još 1 ponuda.";
 return `Možeš poslati još ${remaining} ovaj mjesec.`;
}

export function readConsistentPreviewAllowance(state:RenovaPackageState,value:unknown,readAt=Date.now()):QuoteAllowance|null{
 if(state!=="free"&&state!=="paid")return null;
 const allowance=readQuoteAllowance(value);
 const testLimit=state==="paid"?30:3;
 return allowance?.limit===testLimit && Date.parse(allowance.resetsAt)>readAt ? allowance : null;
}
