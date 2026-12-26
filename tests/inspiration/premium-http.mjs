import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFile,execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
const api=new URL(process.env.API_URL),app=new URL(process.env.APP_URL);
assert.equal(api.hostname,"127.0.0.1");assert.equal(app.origin,"http://127.0.0.1:3000");assert.equal(process.env.GITHUB_ACTIONS,"true");
const db="supabase_db_renova-inspiration-plan";
const ops=createClient(api.origin,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const sql=input=>execFileSync("docker",["exec","-i",db,"psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{input});
function ok(r){assert.ok(!r.error,r.error?.message);return r.data;}
async function account(role){
 const email=randomUUID()+"@renova.invalid",password=randomUUID(),jar=new Map();
 ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic inspiration fixture",
   ...(role==="contractor"?{company_name:"Synthetic trade",services:["Keramika"],service_areas:["Osijek"]}:{})}}));
 const auth=createServerClient(api.origin,process.env.ANON_KEY,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>jar.set(name,value))}});
 const {user}=ok(await auth.auth.signInWithPassword({email,password}));
 assert.match(user.id,/^[a-f0-9-]{36}$/);
 return {id:user.id,auth,cookie:[...jar].map(([n,v])=>n+"="+encodeURIComponent(v)).join("; ")};
}
const [owner, calculatorOnly,free,trade]=await Promise.all([account("client"),account("client"),account("client"),account("contractor")]);
sql(`insert into renova_private.inspiration_plan_test_environment default values;
insert into renova_private.inspiration_plan_test_entitlements(user_id,status,valid_from,valid_until) values
 ('${owner.id}','active',now()-interval '1 hour',now()+interval '1 hour'),
 ('${trade.id}','active',now()-interval '1 hour',now()+interval '1 hour');
insert into renova_private.client_calculator_environment(livemode) values(false);
insert into renova_private.client_calculator_entitlements(user_id,livemode,provider_payment_id,status,valid_from,valid_until)
 values ('${calculatorOnly.id}',false,'synthetic_calculator_only','active',now()-interval '1 hour',now()+interval '1 hour');`);
assert.equal(ok(await calculatorOnly.auth.rpc("has_client_calculator_premium",{p_livemode:false})),true);
assert.equal(ok(await calculatorOnly.auth.rpc("has_inspiration_plan_premium",{p_livemode:false})),false);
assert.equal(ok(await owner.auth.rpc("has_client_calculator_premium",{p_livemode:false})),false);
assert.equal(ok(await owner.auth.rpc("has_inspiration_plan_premium",{p_livemode:true})),false);
const target=new URL("/api/inspiration/premium/plan",app);
const request=(account,method="GET",input={room:"bathroom",scope:"renovation"},origin=app.origin)=>fetch(target,{
 signal:AbortSignal.timeout(10_000),method,headers:{...(account&&{cookie:account.cookie}),...(method==="POST"&&{origin,"content-type":"application/json"})},
 ...(method==="POST"&&{body:JSON.stringify(input)})
});
for(const [who,status,code] of [[null,"guest",401],[calculatorOnly,"locked",403],[free,"locked",403],[trade,"locked",403]]){
 const check=await request(who);
 assert.deepEqual(await check.json(),{status});
 const denied=await request(who,"POST");
 assert.equal(denied.status,code);assert.deepEqual(await denied.json(),{status});assert.match(denied.headers.get("cache-control"),/private, no-store/);
}
assert.deepEqual(await(await request(owner)).json(),{status:"ready"});
const plan=await request(owner,"POST");
assert.equal(plan.status,200);assert.match(plan.headers.get("cache-control"),/private, no-store/);
const output=await plan.json();assert.equal(output.room,"bathroom");assert.equal(output.phases.length,3);assert.ok(output.phases.some(p=>p.title==="Dogovori pregled prije oblaganja"));
assert.equal((await request(owner,"POST",{room:"kitchen",scope:"renovation",details:"unrequested"})).status,400);
assert.equal((await request(owner,"POST",{room:"kitchen",scope:"renovation"},"https://other.invalid")).status,403);
const revoke=()=>new Promise((resolve,reject)=>{
 const child=execFile("docker",["exec","-i",db,"psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{timeout:10_000},
  (err)=>err?reject(err):resolve());
 child.stdin.end(`set lock_timeout='3s'; set statement_timeout='5s'; update renova_private.inspiration_plan_test_entitlements set status='revoked' where user_id='${owner.id}';`);
});
if(process.env.CHECK_INSPIRATION_BROWSER==="true"){
 console.log("Direct signed-in HTTP and scope checks passed; exercising released mobile UI.");
 const {chromium,expect}=await import("@playwright/test");
 const browser=await chromium.launch();
 const pageUrl=new URL("/inspiracija",app).href;
 try{
  async function signedIn(who){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2});
   context.setDefaultTimeout(15_000);
   context.setDefaultNavigationTimeout(20_000);
   await context.route(url=>!["127.0.0.1","localhost"].includes(url.hostname),route=>route.abort());
   await context.addCookies(who.cookie.split("; ").map(part=>{
    const ix=part.indexOf("=");return {name:part.slice(0,ix),value:decodeURIComponent(part.slice(ix+1)),url:app.origin};
   }));
   return {context,page:await context.newPage()};
  }
  async function load(page,expected){
   const status=page.waitForResponse(r=>r.request().method()==="GET"&&r.url()===target.href);
   await page.goto(pageUrl);
   const response=await status;assert.deepEqual(await response.json(),{status:expected});
   await expect(page.getByText("Primjer plana: osvježenje male kupaonice",{exact:true})).toBeVisible();
  }
  const ownerView=await signedIn(owner);
  let ownerPosts=0;
  ownerView.page.on("request",r=>{if(r.url()===target.href&&r.method()==="POST")ownerPosts++;});
  await load(ownerView.page,"ready");
  const planForm=ownerView.page.getByRole("form",{name:"Pripremi osobni plan",exact:true});
  await expect(planForm).toBeVisible();
  assert.equal(ownerPosts,0,"Rendering the page must not start a plan");
  await planForm.getByLabel("Prostorija").selectOption("bathroom");
  await planForm.getByLabel("Opseg").selectOption("renovation");
  const generate=planForm.getByRole("button",{name:"Složi plan",exact:true});
  const firstPost=ownerView.page.waitForResponse(r=>r.request().method()==="POST"&&r.url()===target.href);
  await generate.click();
  const first=await firstPost;assert.equal(first.status(),200);
  assert.deepEqual(first.request().postDataJSON(),{room:"bathroom",scope:"renovation"});
  assert.match(first.headers()["cache-control"],/private, no-store/);
  const title=ownerView.page.getByRole("heading",{name:"Kupaonica · adaptacija",exact:true});
  const phase=ownerView.page.getByRole("heading",{name:"Dogovori pregled prije oblaganja",exact:true});
  await expect(title).toBeVisible();
  await expect(phase).toBeVisible();
  assert.equal(ownerPosts,1);
  console.log("Mobile owner rendered a plan from an explicit HTTP POST; revoking the fixture.");

  await revoke();
  console.log("Disposable database entitlement revoked.");
  const revokedPost=ownerView.page.waitForResponse(r=>r.request().method()==="POST"&&r.url()===target.href);
  await generate.click();
  const rejected=await revokedPost;assert.equal(rejected.status(),403);
  assert.match(rejected.headers()["cache-control"],/private, no-store/);
  // The released component intentionally does not consume denial bodies. Inspect
  // headers here; the separate authenticated fetch below consumes and checks JSON.
  console.log("Actual mobile POST returned 403 after revocation.");
  await expect(title).toHaveCount(0);await expect(phase).toHaveCount(0);await expect(planForm).toHaveCount(0);
  await expect(ownerView.page.getByText("Pristup osobnom planu trenutačno nije dostupan.",{exact:false})).toBeVisible();
  assert.equal(ownerPosts,2);
  console.log("Revoked mobile UI removed the protected plan and the form.");

  for(const [restricted,isContractor] of [[calculatorOnly,false],[trade,true]]){
   const view=await signedIn(restricted);
   let posts=0,gets=0;view.page.on("request",r=>{
    if(r.url()!==target.href)return;
    if(r.method()==="POST")posts++;
    if(r.method()==="GET")gets++;
   });
   if(isContractor){
    await view.page.goto(pageUrl);
    await expect(view.page.getByRole("region",{name:"Ideje za dom",exact:true})).toBeVisible();
    await expect(view.page.getByText("Javna galerija",{exact:true})).toBeVisible();
    await expect(view.page.getByText("Primjer plana: osvježenje male kupaonice",{exact:true})).toHaveCount(0);
    assert.equal(gets,0,"Contractor's basic gallery must not probe the client plan");
   }else{await load(view.page,"locked");assert.equal(gets,1);}
   await expect(view.page.getByRole("form",{name:"Pripremi osobni plan",exact:true})).toHaveCount(0);
   await expect(view.page.getByRole("heading",{name:"Dogovori pregled prije oblaganja",exact:true})).toHaveCount(0);
   assert.equal(posts,0);
   // Direct browser invocation also must be denied, not just hidden from the UI.
   const denied=await view.page.evaluate(async endpoint=>{
    const response=await fetch(endpoint,{signal:AbortSignal.timeout(10_000),method:"POST",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({room:"bathroom",scope:"renovation"})});
    return {code:response.status,body:await response.json()};
   },target.pathname);
   assert.deepEqual(denied,{code:403,body:{status:"locked"}});
   assert.equal(posts,1);
   console.log(isContractor?"Mobile contractor offers no client plan and POST denied.":"Mobile calculator-only client offers no Inspiration plan and POST denied.");
  }
  console.log("PASS genuine signed-in mobile Chromium: explicit render/POST, real granted plan, revocation removes plan and form; calculator-only and contractor cannot start.");
 }finally{await browser.close();}
}else{await revoke();}

const denied=await request(owner,"POST");assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{status:"locked"});
console.log("PASS genuine Next HTTP + GoTrue + PostgreSQL: own Inspiration plan only, calculator-only client and contractor denied, no payload after revocation.");
