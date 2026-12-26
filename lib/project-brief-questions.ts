const defaultScope="Što je točno uključeno, a što se obračunava zasebno?";
const scopeByRoom:Record<string,string>={
 Kupaonica:"Jesu li uključeni priprema podloge, hidroizolacija i odvoz nakon demontaže?",
 Kuhinja:"Obuhvaća li ponuda priključke, montažu i odvoz ili se dogovaraju zasebno?",
};
export const projectDescriptionLimit=3000;
export function getBriefQuestions(room:string){
 return [
  Object.hasOwn(scopeByRoom,room)?scopeByRoom[room]:defaultScope,
  "Možete li odvojiti trošak rada i materijala te naznačiti je li PDV uključen?",
  "Kada možete početi, koliko radovi traju i kako se potvrđuju dodatni radovi?",
 ];
}
export function addBriefQuestions(description:string,questions:string[]){
 const missing=questions.filter(question=>!description.includes(question));
 if(!missing.length)return {kind:"already" as const};
 const prefix=description.trim()?description+"\n\n":"";
 const fragment=missing.map(question=>"- "+question).join("\n");
 const next=prefix+"Pitanja za izvođača:\n"+fragment;
 if(next.length>projectDescriptionLimit)return {kind:"limit" as const};
 return {kind:"added" as const,value:next,count:missing.length};
}
