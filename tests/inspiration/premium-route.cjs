const assert=require("node:assert/strict");const {readFileSync}=require("node:fs");const {stripTypeScriptTypes}=require("node:module");
const moduleText=file=>stripTypeScriptTypes(readFileSync(file,"utf8")).replace(/^import.*$/gm,"").replace(/^export /gm,"");
const mod=new Function(moduleText("lib/inspiration-plan.server.ts")+"\nreturn {parseInspirationPlan,buildInspirationPlan};")();
const app="http://127.0.0.1:3000",db="http://127.0.0.1:54321",url=app+"/api/inspiration/premium/plan";
const env={VERCEL_ENV:"development",RENOVA_INSPIRATION_PLAN_TEST_READY:"true",RENOVA_INSPIRATION_PLAN_TEST_ORIGIN:app,
 RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL:db,NEXT_PUBLIC_SUPABASE_URL:db,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture"};
let role="guest",entitled=false,wrongRoleEntitlement=false,authCalls=0,rpcs=0,loads=0,builds=0;
const auth=()=>({auth:{getUser:async()=>{authCalls++;return {data:{user:role!=="guest"?{id:"fixture-user"}:null}};}},
  rpc:async(name,params)=>{
    rpcs++;assert.equal(name,"has_inspiration_plan_premium");assert.deepEqual(params,{p_livemode:false});
    return role==="backend-failure"?{error:"network"}:{data:(role==="client"&&entitled)||(role==="client"&&wrongRoleEntitlement)};
  }});
const code=moduleText("app/api/inspiration/premium/plan/route.ts").replace('await import("@/lib/inspiration-plan.server")','await loadPlan()');
const {GET,POST}=new Function("process","NextResponse","cookies","createServerClient","loadPlan",code+"\nreturn {GET,POST};")(
 {env},{json:Response.json.bind(Response)},async()=>({}),auth,async()=>{loads++;return {...mod,buildInspirationPlan:(...a)=>{builds++;return mod.buildInspirationPlan(...a);}};});
const unreadable={url,headers:new Headers(),get body(){throw Error("Read before authorization");}};
const post=(body,origin=app)=>new Request(url,{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)});
const read=async(request,expected)=>{const response=await GET(request);assert.deepEqual(await response.json(),{status:expected});assert.match(response.headers.get("cache-control"),/private, no-store/);};
(async()=>{
 env.VERCEL_ENV="production";await read(new Request(url),"unavailable");assert.equal((await POST(unreadable)).status,503);assert.equal(authCalls,0);
 env.VERCEL_ENV="development";
 env.NEXT_PUBLIC_SUPABASE_URL="https://dgmviopnzgqdwrukkbmm.supabase.co";await read(new Request(url),"unavailable");
 env.NEXT_PUBLIC_SUPABASE_URL=db;
 await read(new Request(url.replace("127.0.0.1","localhost")),"guest");
 assert.equal((await POST(unreadable)).status,401);assert.equal(rpcs,0);
 role="client";await read(new Request(url),"locked");assert.equal((await POST(unreadable)).status,403);
 role="contractor";wrongRoleEntitlement=true;await read(new Request(url),"locked");assert.equal((await POST(unreadable)).status,403);wrongRoleEntitlement=false;
 role="backend-failure";await read(new Request(url),"unavailable");assert.equal(loads,0);
 role="client";entitled=true;
 await read(new Request(url),"ready");assert.equal(loads,0);
 assert.equal((await POST(post({room:"bathroom",scope:"renovation"},"https://other.invalid"))).status,403);assert.equal(loads,0);
 assert.equal((await POST(post({room:"kitchen",scope:"renovation",text:"x".repeat(513)}))).status,400);assert.equal(loads,0);
 assert.equal((await POST(post({room:"kitchen",scope:"renovation",text:"unexpected"}))).status,400);
 assert.equal((await POST(post({room:"__proto__",scope:"refresh"}))).status,400);assert.equal(builds,0);
 for(const room of ["bathroom","kitchen","living-room"])for(const scope of ["refresh","renovation"]){
   const response=await POST(post({room,scope}));assert.equal(response.status,200);assert.match(response.headers.get("cache-control"),/no-store/);
   const p=await response.json();assert.equal(p.status,"ready");assert.equal(p.room,room);assert.equal(p.scope,scope);
   assert.equal(p.phases.length,3);assert.ok(p.phases.every(x=>x.title&&x.steps.length&&x.materials.length&&x.verify.length));
 }
 assert.equal(builds,6);
 console.log("Preview-mode/auth gate before body/data; exact scope, six protected scenarios, origin/size guards and no-store.");
})().catch(err=>{console.error(err);process.exitCode=1;});
