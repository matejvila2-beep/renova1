export function readQuoteDecimal(raw:string):{value:number;precise:boolean}{
 const input=raw.trim();
 if(!/^\d{1,9}(?:[.,]\d{1,5})?$/.test(input))return {value:NaN,precise:false};
 const [whole,fraction=""]=input.replace(",",".").split(".");
 return {value:Number(whole+(fraction?"."+fraction:"")),precise:fraction.length<=2};
}
