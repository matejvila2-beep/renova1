const assert=require("node:assert/strict");const {readFileSync}=require("node:fs");const {stripTypeScriptTypes}=require("node:module");
const mod=path=>stripTypeScriptTypes(readFileSync(path,"utf8")).replace(/^import.*$/gm,"").replace(/^export /gm,"");
const pure=new Function(mod("lib/client-calculator-premium.server.ts")+"\nreturn {buildPremiumEstimate,exportPremiumEstimate,parsePremiumInput,PREMIUM_ITEMS};")();
const app="http://127.0.0.1:3000",database="http://127.0.0.1:54321",url=app+"/api/calculator/premium";
const env={VERCEL_ENV:"development",RENOVA_CLIENT_CALCULATOR_TEST_READY:"true",RENOVA_CLIENT_CALCULATOR_TEST_ORIGIN:app,RENOVA_CLIENT_CALCULATOR_TEST_DATABASE_URL:database,NEXT_PUBLIC_SUPABASE_URL:database,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture"};
let role="guest", active=false, dbCount=0, computeCount=0, queryCount=0, rpcCount=0;
const templates=pure.PREMIUM_ITEMS.map((item_name,i)=>({item_name,region:"Osijek",unit:"m²",scope:"=unsafe spreadsheet test",source_url:"https://example.test/benchmark"+i,observed_on:"2025-01-01",valid_until:null,price_min_eur:10+i,price_max_eur:15+i,price_is_floor:false}));
function db(url,key){
 assert.equal(url,database);assert.equal(key,"fixture");dbCount++;
 return {auth:{getUser:async()=>role==="network"?{data:{user:null},error:{status:503}}:{data:{user:role==="guest"?null:{id:"fixture-user"}}}},
 rpc:async(name,args)=>{rpcCount++;assert.equal(name,"has_client_calculator_premium");assert.deepEqual(args,{p_livemode:false});return {data:role==="client"&&active};},
 from:table=>{queryCount++;assert.equal(table,"price_benchmarks");const q={select:()=>q,eq:()=>q,in:()=>q,lte:()=>q,or:()=>q,order:()=>q,limit:async()=>({data:templates,error:null})};return q;}};
}
const {GET,POST}=new Function("process","NextResponse","cookies","createServerClient","buildPremiumEstimate","exportPremiumEstimate","parsePremiumInput","PREMIUM_ITEMS",
 mod("app/api/calculator/premium/route.ts")+"\nreturn {GET,POST};")({env},{json:(body,options)=>Response.json(body,options)},async()=>({getAll:()=>[],set:()=>{}}),db,(...args)=>{computeCount++;return pure.buildPremiumEstimate(...args);},pure.exportPremiumEstimate,pure.parsePremiumInput,pure.PREMIUM_ITEMS);
const guardRequest=()=>({url,get body(){throw Error("Read body before entitlement");},headers:new Headers()});
const request=(data,origin=app)=>new Request(url,{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(data)});
(async()=>{
 delete env.RENOVA_CLIENT_CALCULATOR_TEST_READY;
 assert.deepEqual(await(await GET(new Request(url))).json(),{status:"unavailable"});
 assert.equal((await POST(guardRequest())).status,503);assert.equal(dbCount,0);
 env.RENOVA_CLIENT_CALCULATOR_TEST_READY="true";env.VERCEL_ENV="production";
 assert.equal((await POST(guardRequest())).status,503);assert.equal(dbCount,0);
 env.VERCEL_ENV="development";
 assert.equal((await POST(guardRequest())).status,401);assert.equal(rpcCount,0);
 role="network";assert.equal((await POST(guardRequest())).status,503);assert.equal(rpcCount,0);
 role="contractor";active=true;assert.equal((await POST(guardRequest())).status,403);
 role="client";active=false;assert.equal((await POST(guardRequest())).status,403);
 assert.equal(computeCount,0);assert.equal(queryCount,0);
 active=true;
 assert.deepEqual(await(await GET(new Request(url))).json(),{status:"ready"});assert.equal(queryCount,0);
 const normalized=await GET(new Request(url.replace("127.0.0.1","localhost")));
 assert.deepEqual(await normalized.json(),{status:"ready"});
 assert.equal(pure.parsePremiumInput({preset:"bath-standard",areaM2:4.25}).areaM2,4.25);
 assert.equal((await POST(request({preset:"bath-standard",areaM2:5},"https://other.invalid"))).status,403);
 assert.equal((await POST(request({preset:"bath-standard",areaM2:6.1}))).status,400);
 assert.equal((await POST(request({preset:"bath-standard",areaM2:5.111}))).status,400);
 assert.equal(computeCount,0);assert.equal(queryCount,0);
 const report=await POST(request({preset:"bath-standard",areaM2:5}));
 assert.equal(report.status,200);assert.match(report.headers.get("cache-control"),/no-store/);
 const data=await report.json();assert.equal(data.totals.minEur,165);assert.equal(data.totals.maxEur,null);assert.equal(data.totals.hasUnpriced,true);
 assert.equal(data.phases[0].lines[0].quantity,5);assert.equal(data.phases[0].lines[0].sourceRegion,"Osijek");
 assert.equal(data.phases[1].lines[0].quantity,null);assert.equal(data.phases[1].lines[0].minEur,null);
 assert.ok(data.phases.every(x=>x.checks.length>0&&x.wait));
 const csv=await POST(request({preset:"tile-ready",areaM2:4,format:"csv"}));assert.match(csv.headers.get("content-type"),/^text\/csv/);
 const csvBody=await csv.text();assert.match(csvBody,/'=unsafe spreadsheet test/);assert.doesNotMatch(csvBody,/Skidanje postojećih podnih pločica/);
 const none=pure.buildPremiumEstimate({preset:"bath-complex",areaM2:6,format:"json"},[{...templates[2],valid_until:"2025-01-02"},{...templates[1],source_url:"javascript:foo"}],"2026-01-01");
 assert.equal(none.totals.minEur,null);assert.equal(none.totals.maxEur,null);
 console.log("Client calculator: production unavailable; guest/free/contractor denial before body/price/compute; protected floor-only sourced output/export and safe unknowns.");
})().catch(err=>{console.error(err);process.exitCode=1;});
