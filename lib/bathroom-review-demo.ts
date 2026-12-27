export const reviewItems=[
 {id:"disposal",name:"Odvoz šute",source:"Ponuda B · str. 1",original:"Odvoz šute nije uključen.",additional:"Dopuna ponude B · str. 1: Odvoz šute, 300,00 EUR s PDV-om.",cents:30000},
 {id:"waterproof",name:"Hidroizolacija",source:"Ponuda B · str. 1",original:"Hidroizolacija prema dogovoru, nije obračunata u cijeni.",additional:"Dopuna ponude B · str. 1: Hidroizolacija mokre zone, 250,00 EUR s PDV-om.",cents:25000},
] as const;
export type ItemId=typeof reviewItems[number]["id"];
export type Decision="pending"|"documented"|"outside";
export type Selection=Record<ItemId,Decision>;
export const initialSelection:Selection={disposal:"pending",waterproof:"pending"};
const quoteA=486000, originalQuoteB=446000;
export function getReviewedOffer(selection:Selection,hasWrittenSupplement:boolean) {
 const needsReview=reviewItems.filter(item=>selection[item.id]!=="documented"||!hasWrittenSupplement);
 if(needsReview.length)return {ready:false as const,needsReview};
 const quoteB=originalQuoteB+reviewItems.reduce((sum,item)=>sum+item.cents,0);
 return {ready:true as const,quoteA,quoteB,difference:Math.abs(quoteA-quoteB),cheaper:quoteA<quoteB?"A":quoteA>quoteB?"B":null};
}
