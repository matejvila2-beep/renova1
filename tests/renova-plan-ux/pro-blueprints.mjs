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
