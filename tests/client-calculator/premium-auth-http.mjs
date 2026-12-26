import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
const api=new URL(process.env.API_URL),app=new URL(process.env.APP_URL);
for(const x of [api,app])assert.equal(x.hostname,"127.0.0.1");
assert.equal(process.env.GITHUB_ACTIONS,"true");
const ops=createClient(api.origin,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const database="supabase_db_renova-client-calc";
function sql(text){execFileSync("docker",["exec","-i",database,"psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{input:text});}
function ok(r){assert.ok(!r.error,r.error?.message);return r.data;}
async function account(role){
 const email=randomUUID()+"@renova.invalid",password=randomUUID(), cookies=new Map();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic calculator account",...(role==="contractor"?{company_name:"Synthetic trade",services:["Keramika"],service_areas:["Osijek"]}:{})}}));
 const auth=createServerClient(api.origin,process.env.ANON_KEY,{cookies:{getAll:()=>[...cookies].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>cookies.set(name,value))}});
 ok(await auth.auth.signInWithPassword({email,password}));
 assert.match(user.id,/^[0-9a-f-]{36}$/);
 return {id:user.id,cookie:[...cookies].map(([name,value])=>name+"="+encodeURIComponent(value)).join("; ")};
}
const paid=await account("client"),free=await account("client"),pro=await account("contractor");
sql(`insert into renova_private.client_calculator_environment(livemode) values(false);
insert into renova_private.client_calculator_entitlements(user_id,livemode,provider_payment_id,status,valid_from,valid_until)
values ('${paid.id}',false,'synthetic_paid_client','active',now()-interval '1 hour',now()+interval '1 hour'),
('${pro.id}',false,'synthetic_wrong_role','active',now()-interval '1 hour',now()+interval '1 hour');`);
const endpoint=new URL("/api/calculator/premium",app);
const request=(account,format)=>fetch(endpoint,{method:"POST",headers:{origin:app.origin,"content-type":"application/json",...(account?{cookie:account.cookie}:{})},body:JSON.stringify({preset:"bath-standard",areaM2:5,format})});
for(const [account,expected] of [[null,401],[free,403],[pro,403]]){
 const outcome=await request(account,"json");assert.equal(outcome.status,expected);assert.deepEqual(Object.keys(await outcome.json()),["status"]);
}
const availability=await fetch(endpoint,{headers:{cookie:paid.cookie}});assert.deepEqual(await availability.json(),{status:"ready"});
const report=await request(paid,"json");assert.equal(report.status,200);assert.match(report.headers.get("cache-control"),/no-store/);
const result=await report.json();assert.equal(result.totals.minEur,75);assert.equal(result.totals.maxEur,null);assert.ok(result.phases.flatMap(x=>x.lines).some(x=>x.sourceUrl));
const csv=await request(paid,"csv");assert.equal(csv.status,200);assert.match(csv.headers.get("content-disposition"),/\.csv/);assert.match(await csv.text(),/Demontaža i odvoz/);

if(process.env.CHECK_CALC_BROWSER==="true"){
 const {chromium,expect}=await import("@playwright/test");
 const browser=await chromium.launch();
 try{
  const context=await browser.newContext({viewport:{width:393,height:852}});
  await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await context.addCookies(paid.cookie.split("; ").map(part=>{
   const ix=part.indexOf("=");return {name:part.slice(0,ix),value:decodeURIComponent(part.slice(ix+1)),url:app.origin};
  }));
  const page=await context.newPage();let posts=0;
  page.on("request",request=>{if(request.method()==="POST"&&request.url()===endpoint.href)posts++;});
  await page.goto(new URL("/kalkulator",app).href);
  const generate=page.getByRole("button",{name:"Prikaži detaljni plan",exact:true});
  await expect(generate).toBeEnabled();
  const report=page.getByRole("region",{name:"Detaljni plan radova",exact:true});
  await expect(report).toHaveCount(0);
  assert.equal(posts,0,"Initial page load must not invoke generation");
  await generate.click();
  await expect(report).toBeVisible();
  await expect(report.getByText("Provjeri prije prihvaćanja ponude").first()).toBeVisible();
  await expect(report.getByText(/Ukupna cijena nije poznata/)).toBeVisible();
  assert.equal(posts,1);
  const started=page.waitForEvent("download");
  await report.getByRole("button",{name:"Preuzmi CSV",exact:true}).click();
  assert.equal((await started).suggestedFilename(),"renova-napredni-troskovnik.csv");
  const area=page.getByLabel("Površina tlocrta kupaonice (m²)",{exact:true});
  await area.fill("6");
  await expect(report).toHaveCount(0);
  await expect(generate).toBeEnabled();
  sql("update renova_private.client_calculator_entitlements set status='revoked' where provider_payment_id='synthetic_paid_client';");
  await generate.click();
  await expect(page.getByText("Ovaj račun nema pristup probnom detaljnom planu. Kupnja još nije dostupna.",{exact:true})).toBeVisible();
  await expect(report).toHaveCount(0);
  await context.close();
  console.log("PASS genuine mobile Chromium: explicit paid request only, report and CSV, stale scope hidden, revoked access removes Premium.");
 }finally{await browser.close();}
}

sql("update renova_private.client_calculator_entitlements set status='revoked' where provider_payment_id='synthetic_paid_client';");
assert.equal((await request(paid,"json")).status,403);
console.log("PASS genuine GoTrue cookies + Next HTTP + PostgreSQL: paid client JSON/CSV; guest, free client, contractor and revoked client denied without content.");
