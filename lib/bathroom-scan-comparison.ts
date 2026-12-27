import {categories, readSimpleQuote} from "./bathroom-pdf-pair";
import {toCents} from "./osijek-quote-compare";
import {scanAmountCandidates} from "./bathroom-scan-price-review";
export type ScanSource={key:string;page:number;quote:string;suggest:string};
export type ReviewState=Record<string,{source:string;amount:string;checked:boolean}>;
export const fullScanScope=categories.map(([id])=>id);
export type ScanScopeItem=typeof fullScanScope[number];
export const scanCompareFields=[...categories.map(([id,label])=>({id,label})),{id:"total",label:"Konačno ukupno s PDV-om"}];
type OCRPage={number:number;text:string};
export function scanReviewSources(pages:OCRPage[]){
 return pages.flatMap(p=>scanAmountCandidates(p.text).map(x=>({key:p.number+":"+x.index,page:p.number,quote:x.source,suggest:x.suggestion})));
}
export function suggestScanReview(pages:OCRPage[],sources:ScanSource[]):ReviewState{
 const mapped=readSimpleQuote(pages.map(p=>({number:p.number,lines:p.text.split(/\r?\n/u).map(x=>x.trim()).filter(Boolean)})));
 return Object.fromEntries(scanCompareFields.map(({id})=>{
  const options=id==="total"?(mapped.total?[mapped.total]:[]):mapped.byCategory[id]??[];
  const found=options.length===1?sources.filter(s=>s.page===options[0].page&&s.quote===options[0].quote):[];
  return [id,{source:found.length===1?found[0].key:"",amount:found.length===1?found[0].suggest:"",checked:false}];
 }));
}
const fold=(s:string)=>s.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
export function verifyReviewedScan(sources:readonly ScanSource[],review:ReviewState,confirmedGross:boolean,scope:readonly ScanScopeItem[]=fullScanScope){
 const count=new Set(scope);
 const valid=scope.length>0&&count.size===scope.length&&scope.every(id=>fullScanScope.includes(id));
 const fields=valid?scanCompareFields.filter(item=>item.id==="total"||scope.some(id=>id===item.id)):[];
 const checked=new Map<string,number>(),used=new Set<string>();
 const blockers:string[]=valid?[]:["Odaberi barem jednu stavku opsega."];
 for(const {id,label} of fields){
  const r=review[id],source=r&&sources.find(x=>x.key===r.source);
  const number=r?toCents(r.amount):null;
  if(!r?.checked||!source||number===null){blockers.push(label+": nedostaje potvrđen iznos i izvor.");continue;}
  if(used.has(source.key)){blockers.push(label+": isti izvor već je upotrijebljen.");continue;}
  const prefix=fold(source.quote.split(":")[0]);
  if(id!=="total"&&/nije\s+(ukljuc|uracun|obracun)|izvan\s+ponude|po\s+dogovoru|prema\s+dogovoru|opcijsk/u.test(fold(source.quote))){blockers.push(label+": izvor navodi da opseg nije potvrđen.");continue;}
  const category=categories.find(([key])=>key===id);
  if(category&&!category[2].test(prefix)){blockers.push(label+": ovaj redak nije prepoznat kao ta stavka.");continue;}
  if(id==="total"&&!/^ukupno\s+s\s+pdv(?:-om)?\b/u.test(prefix)){blockers.push("Izvor ne navodi jasan konačni iznos s PDV-om.");continue;}
  if(id!=="total"&&/^ukupno\b/u.test(prefix)){blockers.push(label+": odabran je redak ukupnog iznosa.");continue;}
  used.add(source.key);checked.set(id,number);
 }
 const total=checked.get("total")??null;
 const subtotal=total!==null&&checked.size===fields.length?[...checked].reduce((sum,[id,cents])=>id==="total"?sum:sum+cents,0):null;
 const mismatch=total!==null&&subtotal!==null&&subtotal!==total?{subtotal,total,difference:Math.abs(subtotal-total)}:null;
 if(mismatch)blockers.push("Potvrđeni zbroj stavki ne odgovara ukupnom iznosu.");
 if(sources.some(source=>!used.has(source.key))&&checked.size===fields.length)blockers.push("Postoji još redaka s iznosima koji nisu obuhvaćeni pregledom.");
 if(!confirmedGross)blockers.push("Potvrdi da su navedene cijene konačne i da uključuju PDV.");
 return {total:blockers.length===0?total:null,blockers,confirmed:checked.size,mismatch};
}
export function decideReviewedScans(a:number|null,b:number|null,sameTerms:boolean){
 if(!sameTerms||a===null||b===null||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0)return null;
 return {difference:Math.abs(a-b),cheaper:a===b?null:a<b?"A":"B"};
}

export function reviewedScanReport(a:number|null,b:number|null,sameTerms:boolean,scope:readonly ScanScopeItem[]):string|null {
 const result=decideReviewedScans(a,b,sameTerms);
 if(!result||!scope.length||new Set(scope).size!==scope.length||!scope.every(id=>fullScanScope.includes(id)))return null;
 const money=(cents:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(cents/100);
 const labels=categories.filter(([id])=>scope.includes(id)).map(([,label])=>"- "+label);
 return ["RENOVA · Sažetak pregledanih ponuda","",
  "Potvrđeni ukupni iznosi s PDV-om",
  "Ponuda A: "+money(a!),"Ponuda B: "+money(b!),
  result.cheaper?"Ponuda "+result.cheaper+" ima "+money(result.difference)+" niži navedeni iznos.":"Navedeni iznosi su jednaki.",
  "","Opseg koji je korisnik označio za usporedbu:",...labels,
  "","Ovo je informativni sažetak ručne provjere, ne ponuda ili račun.",
  "Ne uključuje originalne dokumente ni neprovjerene iznose. Prije odluke provjeri i rokove, uvjete rada i jamstvo."
 ].join("\r\n")+"\r\n";
}
