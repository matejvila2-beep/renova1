import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
import {chromium,expect} from "@playwright/test";
import sharp from "sharp";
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
 return {id:signed.data.user.id,jar,auth};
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
   const concept=page.getByRole("region",{name:"Probni koncept iz fotografije i budžeta"});
   await expect(concept).toBeVisible();
   const render=concept.getByRole("button",{name:"Prikaži probni koncept"});
   await expect(render).toBeDisabled();
   await concept.getByLabel("Budžet u eurima",{exact:true}).fill("45,00");
   await concept.getByLabel("Površina poda (4–6 m²)",{exact:true}).fill("5,00");
   const image=await sharp({create:{width:40,height:30,channels:3,background:"#918475"}}).jpeg().toBuffer();
   await concept.getByLabel("Fotografija kupaonice").setInputFiles({name:"private-name.jpg",mimeType:"image/jpeg",buffer:image});
   await expect(concept.getByRole("img",{name:"Lokalni pregled odabrane fotografije"})).toBeVisible();
   await expect(render).toBeDisabled();
   await concept.getByRole("checkbox").check();
   const conceptResponse=page.waitForResponse(r=>r.url()===app+"/api/ai/client-photo-concept"&&r.request().method()==="POST");
   await render.click();
   const photoResult=await conceptResponse;assert.equal(photoResult.status(),200);
   const photoBody=await photoResult.json();assert.equal(photoBody.webLookup,"off");assert.deepEqual(photoBody.materials,[]);
   await expect(concept.getByRole("heading",{name:"Simulirani vizualni koncept"})).toBeVisible();
   await concept.locator("summary",{hasText:"Širi obuhvat"}).click();
   await expect(concept.getByText("Već poznati dio premašuje uneseni budžet.")).toBeVisible();
   await expect(concept.getByRole("link",{name:"Izvor cijene",exact:true})).toHaveAttribute("href","https://fixture.invalid/removal");
   await expect(concept.getByText(/2025-01-01/)).toBeVisible();
   assert.ok(await concept.getByText(/potrebna ponuda/).count()>0);
   const badPhoto=await page.evaluate(async () => {
    const f=new FormData();
    for(const [k,v] of Object.entries({room:"bathroom",area:"5",budget:"45",scope:"bath-standard",consent:"1"}))f.set(k,v);
    f.set("image",new Blob(["not a JPEG"],{type:"image/jpeg"}),"photo.jpg");
    const r=await fetch("/api/ai/client-photo-concept",{method:"POST",body:f});return r.status;
   });
   assert.equal(badPhoto,400);
   const malformed=await page.evaluate(async url=>{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({preset:"bath-complex",areaM2:5,completed:0})});return [r.status,await r.json()];},endpoint);
   assert.deepEqual(malformed,[503,{status:"unavailable"}]);
  }else{
   await expect(button).toHaveCount(0);
   const conceptDenied=await page.evaluate(async()=>{const r=await fetch("/api/ai/client-photo-concept",{method:"POST",body:new FormData()});return r.status;});
   assert.equal(conceptDenied,403);
   const denied=await page.evaluate(async url=>{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({preset:"bath-standard",areaM2:5,completed:0})});return [r.status,await r.json()];},endpoint);
   assert.deepEqual(denied,[403,{status:"locked"}]);
  }
 }
 assert.equal((await owner.auth.rpc("reserve_client_photo_test_attempt")).data,false);
 sql(`insert into renova_private.client_photo_test_actors values (\x27${owner.id}\x27),(\x27${trade.id}\x27);`);
 const attempts=await Promise.all(Array.from({length:5},()=>owner.auth.rpc("reserve_client_photo_test_attempt")));
 assert.ok(attempts.every(r=>!r.error));assert.equal(attempts.filter(r=>r.data===true).length,1);
 assert.equal((await free.auth.rpc("reserve_client_photo_test_attempt")).data,false);
 assert.equal((await trade.auth.rpc("reserve_client_photo_test_attempt")).data,false);
 console.log("PASS one concurrent sandbox attempt per UTC day for an entitled allowlisted client; contractor, free and non-allowlisted rejected.");
 console.log("PASS genuine browser AI entry, cookie entitlement, source-backed cents, strict local model fixture and free/contractor denial.");
} finally {await browser.close();}
