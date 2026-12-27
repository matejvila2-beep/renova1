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

const labels = {
 demolition:/demontaz|rusen/,disposal:/odvoz|sute|otpada/,plumbing:/vodovod|dovod|odvod/,
 waterproof:/hidroizol/,tiles:/keramic|plocic/,fixtures:/sanitarij/,total:/^ukupno\b/,
} as const;
type Source={text:string;page:number;row:number;table:boolean;header:boolean};
type RowProof={field:Field;page:number;row:number;quote:string;status:string;cents:number|null};
const fold=(s:string)=>s.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
const norm=(s:string)=>s.trim().replace(/\s+/gu," ");
const centsOf=(s:string)=>/^(?:\d{1,3}(?:\.\d{3})+|\d{1,7}),\d{2}$/u.test(s)?Number(s.replace(/\D/g,"")):null;
const fields=Object.keys(labels) as Field[];
export function verifyQuoteTable(pages:readonly (readonly string[])[], output:unknown) {
 const sources=pages.flatMap((lines,p)=>{
  let header=false;
  return lines.flatMap((raw,i):Source[]=>{
   const text=raw.trim();
   if(!text)return [];
   if(/EUR\s*\/\s*jed\..*Ukupno\s+EUR/iu.test(text)){header=true;return [];}
   const table=header&&/^[0-9oO]{2,3}\s{2,}/u.test(text);
   return [{text,page:p+1,row:i+1,table,header}];
  });
 });
 const accepted:RowProof[]=[];
 const rejected:string[]=[];
 const matched=new Set<string>();
 const key=(x:{page:number;row:number})=>x.page+":"+x.row;
 for(const claim of Array.isArray(output)?output:[]){
  if(!Array.isArray(claim)||claim.length!==5){rejected.push("invalid");continue;}
  const [field,page,quote,status,cents]=claim as [Field,unknown,unknown,unknown,unknown];
  if(!fields.includes(field)||!Number.isInteger(page)||typeof quote!=="string"||quote.length>400||
   !labels[field].test(fold(norm(quote)).replace(/^[0-9o]{2,3}\s+/u,""))){rejected.push("invalid");continue;}
  const hits=sources.filter(x=>norm(x.text)===norm(quote));
  if(hits.length!==1||matched.has(key(hits[0]))){rejected.push(field);continue;}
  const hit=hits[0]; const origin={field,page:hit.page,row:hit.row,quote:hit.text};
  if(hit.table){
   const parts=hit.text.split(/\s{2,}/u);
   const qty=parts[2]||"";
   const unit=parts.length===5?centsOf(parts[3]):null;
   const total=parts.length===5?centsOf(parts[4]):null;
   const supported=parts.length===5&&/^\d+(?:,\d{1,3})?$/u.test(qty);
   const consistent=supported&&unit!==null&&total!==null&&Math.abs(Number(qty.replace(",","."))*unit-total)<0.51;
   if(!consistent){
    if(cents!==null){rejected.push(field);continue;}
    accepted.push({...origin,status:"unreadable",cents:null});
   }else{
    if(status!=="priced"||total!==cents){rejected.push(field);continue;}
    accepted.push({...origin,status:"priced",cents:total});
   }
  }else{
   const proof=verifyPdfEvidence(pages,{[field]:[page,hit.text,status,cents]}).accepted[0];
   if(!proof){rejected.push(field);continue;}
   accepted.push({...origin,status:proof.status,cents:proof.cents});
  }
  matched.add(key(hit));
 }
 // Never turn a row omitted by the model into a confirmed fact.
 const review=sources.filter(x=>!matched.has(key(x))&&(x.table||fields.some(f=>labels[f].test(fold(x.text)))))
  .map(x=>({page:x.page,row:x.row,quote:x.text}));
 const totals=accepted.filter(x=>x.field==="total");
 const subtotal=accepted.filter(x=>x.field!=="total").reduce((n,x)=>n+(x.cents??0),0);
 return {accepted,rejected,review,canCompare:rejected.length===0&&review.length===0&&totals.length===1&&totals[0].status==="included_vat"&&totals[0].cents===subtotal&&accepted.every(x=>x.field==="total"||x.status==="priced")};
}
