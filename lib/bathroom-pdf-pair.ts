export const categories=[
 ["demo","Demontaža",/demontaz|rusen/],["haul","Odvoz šute",/odvoz/],["water","Vodovod i odvodnja",/vodovod|dovod|odvod/],["seal","Hidroizolacija",/hidroizol/],["tile","Pločice",/plocic|keramic/],["fit","Montaža sanitarija",/sanitarij/],
] as const;
type Page={number:number;lines:readonly string[]};
type RecordLine={page:number;quote:string;cents:number|null};
const fold=(s:string)=>s.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
const money=/^\s*([^:]+):\s*((?:\d{1,3}(?:\.\d{3})+|\d{1,7}),\d{2})\s*(EUR|€)\s*$/iu;
export function readSimpleQuote(pages:readonly Page[]){
 const byCategory:Record<string,RecordLine[]>={};
 const totals:(RecordLine&{vat:boolean})[]=[];
 const unknown:RecordLine[]=[];
 for(const page of pages)for(const quote of page.lines){
  const prefix=fold(quote.split(":")[0]);
  const m=quote.match(money);
  const cents=m?Number(m[2].replace(/\D/g,"")):null;
  const entry={page:page.number,quote,cents};
  if(/^ukupno\b/.test(prefix)){totals.push({...entry,vat:/^ukupno\s+s\s+pdv(?:-om)?\s*$/.test(prefix)});continue;}
  const keys=categories.filter(([, , pattern])=>pattern.test(prefix));
  if(keys.length===1){const key=keys[0][0];(byCategory[key]??=[]).push(entry);}
  else if(!/^test ponuda (a|b)$/.test(fold(quote)))unknown.push(entry);
 }
 const blocks:string[]=[];
 if(pages.some(x=>!x.lines.length)||!pages.length)blocks.push("Jedna ili više stranica nemaju čitljiv tekst.");
 for(const [key,label] of categories) {
  const entries=byCategory[key]||[];
  if(entries.length!==1||entries[0].cents===null)blocks.push(label+": nedostaje jasan, zaseban iznos.");
 }
 if(unknown.length)blocks.push("Ima redaka koji nisu razvrstani. Provjeri ih u izvornom PDF-u.");
 const total=totals.length===1?totals[0]:null;
 if(!total?.vat||total.cents===null)blocks.push("Konačan iznos s uključenim PDV-om nije jasno označen.");
 const sum=Object.values(byCategory).flat().reduce((n,x)=>n+(x.cents??0),0);
 if(total?.cents!=null&&total.cents!==sum)blocks.push("Zbroj stavki ne odgovara ukupnom iznosu.");
 return {byCategory,unknown,total,blocks};
}
type Offer=ReturnType<typeof readSimpleQuote>;
export function confirmedDifference(a:Offer,b:Offer,confirmed:boolean){
 if(!confirmed||a.blocks.length||b.blocks.length||a.total?.cents==null||b.total?.cents==null)return null;
 return {cheaper:a.total.cents===b.total.cents?null:a.total.cents<b.total.cents?"A":"B",cents:Math.abs(a.total.cents-b.total.cents)};
}

export function offerClarification(offer:Offer){
 if(!offer.blocks.length)return null;
 const questions=categories.flatMap(([id,label])=>{
  const rows=offer.byCategory[id]??[];
  if(rows.length===1&&rows[0].cents!==null)return [];
  if(rows.some(r=>/nije ukljucen|izvan ponude/.test(fold(r.quote))))
   return [label+": možete li tu stavku ponuditi zasebno i navesti cijenu s PDV-om?"];
  if(rows.length>1)return [label+": možete li pojasniti koji redovi ulaze u konačnu cijenu i koje količine pokrivaju?"];
  return [label+": je li uključeno i možete li navesti zasebnu cijenu?"];
 });
 if(offer.total?.vat!==true||offer.total.cents===null)
  questions.push("Koji je konačan iznos za plaćanje? Navedite je li PDV uključen ili se ne obračunava.");
 if(offer.blocks.some(x=>x.startsWith("Zbroj")))questions.push("Možete li poslati usklađen zbroj stavki i konačan iznos?");
 if(offer.unknown.length||offer.blocks.some(x=>x.startsWith("Jedna")))questions.push("Možete li poslati čitljivu tablicu s količinama i iznosima po stavci?");
 return ["Pozdrav, hvala na ponudi za kupaonicu. Prije odluke molim pojašnjenje:","",...questions.map((q,i)=>(i+1)+". "+q),"","Hvala!"].join("\n");
}
