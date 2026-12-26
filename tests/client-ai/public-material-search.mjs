import assert from "node:assert/strict";
import {lookupPayload,readLookup,searchMaterials} from "../../lib/client-public-material-search.ts";
const ymd="2026-12-26", src="https://www.bauhaus.hr/hidroizolacijske-smjese-i-smjese-za-brtvljenje/sika-hidroizolacijska-masa-sikalastic-200-w/p/22250872";
function fixture(text="waterproof EUR 35.50", url=src, called=true, state="completed"){
 return {status:state,output:[...(called?[{type:"web_search_call",status:"completed"}]:[]),{type:"message",role:"assistant",content:[{type:"output_text",text,annotations:[{type:"url_citation",url,start_index:0,end_index:text.length}]}]}]};
}
const good=readLookup(fixture(),ymd);
assert.deepEqual(good.map(r=>[r.priceCents,r.url,r.checkedOn,r.pack]),[[3550,src,ymd,"5 kg"]]);
assert.equal(readLookup(fixture("waterproof EUR 35,50"),ymd)[0].priceCents,3550);
for(const data of [
 fixture("waterproof EUR 7.10 per kg"),fixture("waterproof EUR 0.00"),fixture("waterproof EUR 515.00"),
 fixture("adhesive EUR 35.50"),fixture("waterproof EUR 35.50",src.replace("22250872","11110872")),
 fixture("waterproof EUR 35.50",src.replace("www.bauhaus.hr","www.bauhaus.hr.attacker.invalid")),
 fixture(undefined,undefined,false),fixture(undefined,undefined,true,"incomplete"),
])assert.deepEqual(readLookup(data,ymd),[]);
let n=0;
assert.deepEqual(await searchMaterials("fixture",ymd,async(url,request)=>{
 n++;assert.equal(url,"https://ai-gateway.vercel.sh/v1/responses");
 assert.equal(request.redirect,"error");assert.equal(request.cache,"no-store");
 const payload=JSON.parse(request.body);
 assert.deepEqual(payload,lookupPayload());assert.equal(payload.store,false);
 assert.equal(payload.max_tool_calls,1);
 assert.deepEqual(payload.tools[0].filters.allowed_domains,["bauhaus.hr","pevex.hr"]);
 return Response.json(fixture());
}),good);
assert.equal(n,1);
for(const f of [
 async()=>new Response("x",{status:429}),async()=>{throw new Error("offline");},
 async()=>new Response("x".repeat(97000)),async()=>new Response("{"),
])assert.deepEqual(await searchMaterials("fixture",ymd,f),[]);
console.log("PASS only exact source-cited package prices; reject missing, wrong or ambiguous results; fixed public-only payload; graceful failures.");
