import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect} from "@playwright/test";

const api=new URL(process.env.API_URL);
const app=new URL(process.env.APP_URL);
for(const url of [api,app])assert.ok(url.protocol==="http:"&&url.hostname==="127.0.0.1","Disposable loopback only");
const auth={persistSession:false,autoRefreshToken:false};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,{auth});
function ok(r,label){assert.ok(!r.error,label+": "+(r.error?.message||""));return r.data;}
async function account(name,role){
 const email=name.toLowerCase()+"@renova.invalid",password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:name,...(role==="contractor"?{company_name:name,services:["Keramika"],service_areas:["Osijek"]}:{})}}),"Create "+name);
 const db=createClient(api.href,process.env.ANON_KEY,{auth});
 ok(await db.auth.signInWithPassword({email,password}),"API session "+name);
 return {id:user.id,email,password,db};
}
async function project(owner,title,status){
 return ok(await owner.db.from("projects").insert({client_id:owner.id,title,property_type:"Kupaonica",city:"Osijek",area_m2:7,status}).select("id").single(),title).id;
}
const owner=await account("DashboardOwner","client");
const contractor=await account("DashboardContractor","contractor");
const outsider=await account("DashboardOutsider","contractor");
const active=await project(owner,"Synthetic current bathroom","open");
const archived=await project(owner,"Synthetic archived bathroom","cancelled");
const visible=await project(owner,"Synthetic visible interest","open");
const hidden=await project(owner,"Synthetic private former lead","cancelled");
const quote=ok(await contractor.db.rpc("submit_contractor_quote",{p_project_id:active,p_total_eur:125,p_description:"Synthetic smoke offer",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]}),"Submit synthetic quote");
ok(await owner.db.from("quotes").update({status:"accepted"}).eq("id",quote).select("id").single(),"Accept synthetic quote");
ok(await ops.from("contractor_interests").insert([{contractor_id:contractor.id,project_id:visible,status:"pending"},{contractor_id:contractor.id,project_id:hidden,status:"declined"}]),"Seed interest projections");
assert.equal(ok(await contractor.db.from("projects").select("id").eq("id",hidden),"Fixture project privacy").length,0);
assert.equal(ok(await outsider.db.from("contractor_interests").select("project_id"),"Fixture interest isolation").length,0);
const browser=await chromium.launch();
const start=async (account,pathname,viewport)=>{
 const context=await browser.newContext({viewport});
 await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const page=await context.newPage();
 if(account){
  await page.goto(new URL("/prijava?next=%2Fdashboard",app).href);
  await page.getByRole("button",{name:"Prijava",exact:true}).click();
  await page.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
  await page.getByLabel("E-mail",{exact:true}).fill(account.email);
  await page.getByLabel("Lozinka",{exact:true}).fill(account.password);
  await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
  await page.waitForURL("**/dashboard");
 }else await page.goto(new URL(pathname,app).href);
 return {page,context};
};
try{
 const client=await start(owner,"/dashboard",{width:393,height:852});
 const heading=client.page.getByRole("heading",{name:"Synthetic current bathroom"});
 await expect(heading).toBeVisible();
 await expect(heading.locator("..")).toContainText("Ponuda prihvaćena");
 const archive=client.page.getByText("Završeni i otkazani projekti (2)",{exact:true});
 await expect(archive).toBeVisible();
 await expect(client.page.getByText("Synthetic archived bathroom",{exact:true})).toBeHidden();
 await archive.click();
 await expect(client.page.getByText("Synthetic archived bathroom",{exact:true})).toBeVisible();
 console.log("PASS client mobile: active/archive and accepted label");
 const pro=await start(contractor,"/dashboard",{width:1366,height:900});
 const section=pro.page.getByRole("region",{name:"Poslani interesi"});
 await expect(section.getByText("Synthetic visible interest")).toBeVisible();
 await expect(section.getByText("Čeka odgovor")).toBeVisible();
 await expect(section.getByRole("link",{name:/Otvori projekt/})).toHaveAttribute("href","/projekt/"+visible);
 const opaque=section.getByText("Projekt — detalji nisu dostupni",{exact:true}).locator("../..");
 await expect(opaque).toContainText("Odbijen");
 await expect(opaque.getByRole("link")).toHaveCount(0);
 await expect(pro.page.getByText("Synthetic private former lead")).toHaveCount(0);
 await pro.context.close();
 const other=await start(outsider,"/dashboard",{width:1024,height:768});
 await expect(other.page.getByRole("heading",{name:"Otvoreni projekti"})).toBeVisible();
 await expect(other.page.getByRole("region",{name:"Poslani interesi"})).toHaveCount(0);
 await expect(other.page.getByText("Synthetic private former lead")).toHaveCount(0);
 await other.context.close();
 const publicPage=await start(null,"/dashboard",{width:393,height:852});
 await publicPage.page.waitForURL("**/prijava?next=%2Fdashboard");
 await publicPage.context.close();
 console.log("PASS genuine local sign-in and public redirect; sent interest visible to sender only, inaccessible title/link suppressed");
 let intercepted=0;
 await client.page.route(url=>url.origin===api.origin&&url.pathname==="/rest/v1/notifications",route=>{
  if(route.request().method()==="OPTIONS")return route.continue();
  intercepted++;
  return route.fulfill({status:400,headers:{"access-control-allow-origin":app.origin},contentType:"application/json",body:JSON.stringify({message:"Disposable outage"})});
 });
 await client.page.reload();
 await expect.poll(()=>intercepted).toBeGreaterThan(0);
 await expect(client.page.getByRole("status").filter({hasText:"Dio pregleda nije dostupan."})).toContainText("Obavijesti",{timeout:12000});
 await expect(heading).toBeVisible();
 await client.context.close();
 console.log("PASS project remains visible under explicit local notifications failure");
}finally{await browser.close();}
