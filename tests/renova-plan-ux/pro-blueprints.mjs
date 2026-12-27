import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {getQuoteBlueprint:f,hasTestQuoteBlueprints:enabled}=require(process.env.RENOVA_TEST_PRO_BLUEPRINT_JS);
const sandbox="https://llpmfoudzefuxzowfaps.supabase.co";
assert(enabled("true",sandbox,"contractor",true));
assert(!enabled("true",sandbox,"client",true));
assert(!enabled("true",sandbox,"contractor",false));
assert(!enabled("false",sandbox,"contractor",true));
assert(!enabled("true","https://renova-dom.eu","contractor",true));
for(const type of ["bathroom","flooring"]){
 const lines=f(type,3);assert.equal(lines.length,3);lines.forEach(x=>assert.deepEqual(Object.keys(x),["name","unit"]));
 assert.equal(f(type,2),null);
}
assert.equal(f("toString",3),null);
assert.equal(f("bathroom",13),null);
console.log("Pro template access fails closed and blueprints contain no copied prices or tax.");

const {appendQuoteBlueprint,hasQuoteInput}=require(process.env.RENOVA_TEST_PRO_BLUEPRINT_JS);
const defaults={key:"blank",name:"",quantity:"1",unit:"kom",unitPrice:"",category:"radovi",vatRate:"25",priceIncludesVat:true};
const typed={...defaults,key:"manual",name:"Odvoz",quantity:"1,5",unit:"m³",unitPrice:"69,90",vatRate:"13",priceIncludesVat:false};
const hiddenEdit={...defaults,key:"vat-edited",vatRate:"0"};
assert(!hasQuoteInput(defaults));assert(hasQuoteInput(hiddenEdit));assert(hasQuoteInput({...defaults,quantity:""}));
const input=Object.freeze([Object.freeze(typed),Object.freeze(defaults),Object.freeze(hiddenEdit)]);
const blueprint=f("bathroom",3);
let id=0;
const result=appendQuoteBlueprint(input,blueprint,()=>String(++id));
assert.equal(result.length,5);assert.equal(result[0],typed);assert.equal(result[1],hiddenEdit);
result.slice(2).forEach((row,i)=>{
 assert.deepEqual({name:row.name,unit:row.unit},blueprint[i]);
 assert.equal(row.quantity,"");assert.equal(row.unitPrice,"");assert.equal(row.vatRate,"");
});
assert.equal(new Set(result.map(x=>x.key)).size,result.length);
const full=Array.from({length:10},(_,i)=>({...typed,key:String(i)}));
assert.equal(appendQuoteBlueprint(full,blueprint,()=>{throw Error("stale capacity must not append anything")}),full);
assert.equal(appendQuoteBlueprint(full,[],()=>{throw Error("empty blueprint must not append anything")}),full);
console.log("Real quote draft append keeps manual input, clears pricing for templates and rejects stale capacity without changes.");
