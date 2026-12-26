function decimalInRange(raw:string,min:number,max:number):number|null{
 const value=raw.trim();
 if(!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(value))return null;
 const parsed=Number(value.replace(",","."));
 return Number.isFinite(parsed)&&parsed>=min&&parsed<=max?parsed:null;
}

export function parseProjectArea(raw:string,max=100_000):number|null{
 return decimalInRange(raw,1,max);
}

export function parseProjectBudget(raw:string):{kind:"empty"}|{kind:"amount";amount:number}|{kind:"invalid"}{
 if(!raw.trim())return {kind:"empty"};
 const amount=decimalInRange(raw,0,100_000_000);
 return amount===null?{kind:"invalid"}:{kind:"amount",amount};
}
