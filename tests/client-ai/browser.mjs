import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
import {chromium,expect} from "@playwright/test";
const app="http://127.0.0.1:3000", api=new URL(process.env.API_URL);
assert.equal(api.hostname,"127.0.0.1");
assert.equal(process.env.GITHUB_ACTIONS,"true");
const ops=createClient(api.origin,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function account(role){
 const email=randomUUID()+"@renova.invalid",password=randomUUID(),jar=new Map();
 const create=await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic AI fixture",...(role==="contractor"?{company_name:"Synthetic trades",services:["Keramika"],service_areas:["Osijek"]}:{})}});
 assert.equal(create.error,null);
 const auth=createServerClient(api.origin,process.env.ANON_KEY,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>jar.set(name,value))}});
 const signed=await auth.auth.signInWithPassword({email,password});assert.equal(signed.error,null);
 return {id:signed.data.user.id,jar};
}
const [owner,free,trade]=await Promise.all([account("client"),account("client"),account("contractor")]);
for(const {id} of [owner,trade])assert.match(id,/^[a-f0-9-]{36}$/);
const sql=input=>execFileSync("docker",["exec","-i","supabase_db_renova-client-ai","psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{input,timeout:10000});
sql(`insert into renova_private.client_ai_plan_test_environment default values;
insert into renova_private.client_ai_plan_test_entitlements(user_id,status,valid_from,valid_until)
values ('${owner.id}','active',now()-interval '1 hour',now()+interval '1 hour'),('${trade.id}','active',now()-interval '1 hour',now()+interval '1 hour');`);
const browser=await chromium.launch();
const endpoint="/api/ai/client-plan";
try {
 for(const [who,status] of [[owner,"ready"],[free,"locked"],[trade,"locked"]]){
  const context=await browser.newContext({viewport:{width:393,height:852}});
  await context.route(url=>!["127.0.0.1","localhost"].includes(url.hostname),r=>r.abort());
  await context.addCookies([...who.jar].map(([name,value])=>({name,value,url:app})));
  const page=await context.newPage();
  const result=page.waitForResponse(r=>r.url()===app+endpoint&&r.request().method()==="GET");
  await page.goto(app+"/ai");
  assert.deepEqual(await(await result).json(),{status});
  const form=page.getByRole("region",{name:"Probni AI planer"});
  const button=form.getByRole("button",{name:"Složi probni plan"});
  if(status==="ready"){
   const post=page.waitForResponse(r=>r.url()===app+endpoint&&r.request().method()==="POST");
   await button.click();assert.equal((await post).status(),200);
   await expect(form.getByRole("heading",{name:"Preostali koraci"})).toBeVisible();
   await expect(form.getByText(/50,00.*60,00/)).toBeVisible();
   await expect(form.getByRole("link",{name:"Izvor",exact:true})).toHaveAttribute("href","https://fixture.invalid/removal");
   await form.getByLabel("Radovi").selectOption("roof");
   const roofPost=page.waitForResponse(r=>r.url()===app+endpoint&&r.request().method()==="POST");
   await button.click();assert.equal((await roofPost).status(),200);
   await expect(form.getByText("Dogovori pregled pokrova i stanja postojeće konstrukcije.")).toBeVisible();
   await expect(form.getByText("Koja se površina obračunava i kako se potvrđuje izmjera?")).toBeVisible();
   await expect(form.getByRole("heading",{name:"Orijentacijske stavke, ne cijena cijelog projekta"})).toHaveCount(0);
   const malformed=await page.evaluate(async url=>{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({preset:"bath-complex",areaM2:5,completed:0})});return [r.status,await r.json()];},endpoint);
   assert.deepEqual(malformed,[503,{status:"unavailable"}]);
  }else{
   await expect(button).toHaveCount(0);
   const denied=await page.evaluate(async url=>{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({exterior:"facade",completed:0,detailsKnown:false})});return [r.status,await r.json()];},endpoint);
   assert.deepEqual(denied,[403,{status:"locked"}]);
  }
 }
 console.log("PASS genuine browser AI entry, cookie entitlement, source-backed cents, strict local model fixture and free/contractor denial.");
} finally {await browser.close();}
