const ids = ["demolition","disposal","plumbing","waterproof","tiles","fixtures","total"] as const;
type Field = typeof ids[number];
type Label = "priced"|"excluded"|"unclear"|"included_unpriced"|"included_vat"|"excluded_vat"|"unknown_vat";
type Evidence = {field:Field;page:number;quote:string;status:Label;cents:number|null;correctedPage:boolean;normalizedStatus:boolean};
const terms:Record<Field,RegExp> = {
 demolition:/demontaž|rušen/iu, disposal:/odvoz|šut[aeu]/iu, plumbing:/dovod|odvod|vodovod/iu,
 waterproof:/hidroizol/iu,tiles:/keramič|pločic/iu,fixtures:/sanitarij/iu,total:/^ukupno\b/iu,
};
export function verifyPdfEvidence(pages:readonly (readonly string[])[], output:unknown) {
 const accepted:Evidence[]=[];
 const rejected:Field[]=[];
 if(!output||typeof output!=="object"||Array.isArray(output))return {accepted,rejected:[...ids]};
 const claims=output as Record<string,unknown>;
 for(const field of ids){
  const value=claims[field];
  if(value===undefined)continue;
  if(!Array.isArray(value)||value.length!==4){rejected.push(field);continue;}
  const [claimedPage,quote,hint,cents]=value;
  if(!Number.isInteger(claimedPage)||typeof quote!=="string"||quote.length<5||quote.length>400||!terms[field].test(quote)){
   rejected.push(field);continue;
  }
  const sources=pages.flatMap((lines,index)=>lines.filter(line=>line.trim()===quote).map(()=>index+1));
  if(sources.length!==1){rejected.push(field);continue;}
  const money=[...quote.matchAll(/(?<![\d.])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}\s*(?:EUR|€)/giu)];
  const amount=money.length===1?Number(money[0][0].replace(/[^\d]/g,"")):null;
  let status:Label;
  if(field==="total")status=/\bbez\s+pdv/iu.test(quote)?"excluded_vat":/\bs\s+pdv/iu.test(quote)?"included_vat":"unknown_vat";
  else if(/prema dogovoru|naknadno|po dogovoru/iu.test(quote))status="unclear";
  else if(/nije\s+uključen|nije\s+obračunat|izvan\s+ponude/iu.test(quote))status="excluded";
  else if(money.length===1)status="priced";
  else if(/uključen/iu.test(quote)&&money.length===0)status="included_unpriced";
  else status="unclear";
  const bill=field==="total"||status==="priced";
  if(bill&&(amount===null||!Number.isSafeInteger(amount)||amount!==cents)||!bill&&cents!==null){rejected.push(field);continue;}
  accepted.push({field,page:sources[0],quote,status,cents:bill?amount:null,correctedPage:sources[0]!==claimedPage,normalizedStatus:status!==hint});
 }
 return {accepted,rejected};
}
