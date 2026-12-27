import {toCents} from "./osijek-quote-compare";
export function scanAmountCandidates(text:string){
 return text.split(/\r?\n/u).slice(0,120).flatMap((raw,index)=>{
  const source=raw.trim();
  if(!source||source.length>260)return [];
  const matches=[...source.matchAll(/(?<![\p{L}\d.,+\-])(?:\d{1,3}(?:\.\d{3})+|\d{1,7}),\d{2}\s*(?:EUR\b|€)/giu)];
  if(matches.length!==1||/\d\s+$/u.test(source.slice(0,matches[0].index)))return [];
  const allowed=matches[0][0].replace(/\s*(?:EUR|€)\s*$/iu,"").replace(/\./gu,"");
  return toCents(allowed)===null?[]:[{index,source,suggestion:allowed}];
 }).slice(0,18);
}
