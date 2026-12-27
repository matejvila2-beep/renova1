export const work = [
  ["removal","Demontaža"],["disposal","Odvoz šute"],["plumbing","Vodovod i odvodnja"],
  ["waterproof","Hidroizolacija"],["tiles","Keramičarski radovi"],["fixtures","Montaža sanitarija"],
] as const;
type Line = {state:"priced"|"excluded"|"unclear"; cents?:number};
export type Offer = {total:number; tax:"included"|"excluded"|"unknown"; lines:Line[]};
const priced=(cents:number):Line=>({state:"priced",cents});
const a:Offer={total:486000,tax:"included",lines:[48000,18000,102000,47000,173000,98000].map(priced)};
const b:Offer={total:446000,tax:"included",lines:[48000,18000,102000,47000,143000,88000].map(priced)};
export const examples = [
 {id:"scope",label:"Je li jeftinija stvarno bolja?", a, b:{...b,lines:[priced(48000),{state:"excluded"},priced(102000),{state:"unclear"},priced(198000),priced(98000)]}},
 {id:"same",label:"Isti radovi, druga cijena",a,b},
 {id:"vat",label:"Jedna ponuda nema PDV u cijeni",a,b:{...b,tax:"excluded"}},
] satisfies {id:string;label:string;a:Offer;b:Offer}[];
const amount=(line:Line)=>line.state==="priced"&&Number.isSafeInteger(line.cents)&&line.cents!>=0?line.cents!:null;
export function compareBathroomOffers(a:Offer,b:Offer){
 const rows=work.map(([id,label],i)=>({id,label,a:a.lines[i],b:b.lines[i]}));
 const gaps=rows.filter(row=>amount(row.a)===null||amount(row.b)===null);
 const sum=(x:Offer)=>x.lines.reduce((t,line)=>t+(amount(line)??0),0);
 const amountsReconcile=sum(a)===a.total&&sum(b)===b.total;
 const sameTax=a.tax==="included"&&b.tax==="included";
 const comparable=sameTax&&!gaps.length&&amountsReconcile;
 const headline=!sameTax?"Ne uspoređuj ukupne cijene dok PDV nije razjašnjen":
  gaps.length?"Jeftiniji iznos ne znači jeftinije iste radove":
  !amountsReconcile?"Zbroj stavki ne odgovara ukupnom iznosu":
  "Stavke i PDV su usporedivi u ovom primjeru";
 return {rows,comparable,headline,difference:Math.abs(a.total-b.total),cheaper:a.total<b.total?"A":b.total<a.total?"B":null,
  questions:[...(!sameTax?["Zatraži konačan iznos za plaćanje i potvrdu PDV-a za obje ponude."]:[]),
  ...gaps.map(row=>row.label+": "+(row.a.state==="excluded"||row.b.state==="excluded"?"zatraži zasebnu cijenu za stavku koja nije uključena.":"potvrdi je li stavka uključena i zatraži cijenu.")),
  ...(!amountsReconcile?["Zatraži pojašnjenje razlike između ukupnog iznosa i zbroja stavki."]:[]),
  "Potvrdi jesu li uključeni isti materijali i količine te što pokriva jamstvo."]};
}
