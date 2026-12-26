import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect,devices} from "@playwright/test";
const app=new URL(process.env.APP_URL), api=new URL(process.env.API_URL);
for(const value of [app,api])assert.ok(value.protocol==="http:"&&value.hostname==="127.0.0.1");
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,opts);
function ok(result){assert.ok(!result.error,JSON.stringify(result.error));return result.data;}
async function account(role){
 const email=randomUUID()+"@renova.invalid", password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic planner",...(role==="contractor"?{company_name:"Synthetic painter",services:["Bojanje"],service_areas:["Osijek"]}:{})}}));
 const db=createClient(api.href,process.env.ANON_KEY,opts);
 ok(await db.auth.signInWithPassword({email,password}));
 return {id:user.id,db,email,password};
}
const owner=await account("client"),other=await account("client"),contractor=await account("contractor");
const date=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
const table="user_workspace_items";
ok(await owner.db.from(table).insert([
 {item_type:"task",title:"Synthetic overdue task",body:"Hidden synthetic task body",due_at:date(-5)},
 {item_type:"task",title:"Synthetic upcoming task",due_at:date(8)},
 {item_type:"task",title:"Synthetic third task",due_at:date(9)},
 {item_type:"task",title:"Synthetic fourth task",due_at:date(10)},
 {item_type:"task",title:"Synthetic task without a date"},
 {item_type:"note",title:"Synthetic note does not show"}
].map(item=>({body:"",...item}))));
const done=ok(await owner.db.from(table).insert({item_type:"task",title:"Synthetic completed task",due_at:date(-10)}).select("id").single());
ok(await owner.db.from(table).update({is_done:true}).eq("id",done.id));
ok(await other.db.from(table).insert({item_type:"task",title:"Another owner private title",due_at:date(-10)}));
const projectTitle="Synthetic owner project for dashboard";
ok(await owner.db.from("projects").insert({client_id:owner.id,title:projectTitle,property_type:"Kupaonica",city:"Osijek",area_m2:7,status:"open"}));
const browser=await chromium.launch();
const contextOptions={...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR"};
async function login(account,page){
 await page.goto(app.origin+"/prijava?mode=login&next=%2Fdashboard");
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(account.email);
 await page.locator('input[type="password"]').fill(account.password);
 await page.locator("form").filter({has:page.locator('input[type="password"]')}).getByRole("button",{name:"Prijavi se",exact:true}).click();
 await page.waitForURL("**/dashboard");
}
const plannerUrl=url=>url.origin===api.origin&&url.pathname.endsWith("/rest/v1/user_workspace_items");
try{
 const page=await browser.newPage(contextOptions);
 let requestURL;
 page.on("request",request=>{const url=new URL(request.url());if(plannerUrl(url))requestURL=url;});
 await login(owner,page);
 const preview=page.getByRole("region",{name:"Rokovi iz planera"});
 await expect(preview).toBeVisible({timeout:15000});
 await expect(preview.getByRole("listitem")).toHaveCount(3);
 await expect(preview).toContainText("Synthetic overdue task");
 await expect(preview).toContainText("Rok je prošao");
 await expect(preview).toContainText("Synthetic upcoming task");
 for(const forbidden of ["Synthetic fourth task","Synthetic task without a date","Synthetic note does not show","Synthetic completed task","Another owner private title","Hidden synthetic task body"])await expect(page.getByText(forbidden,{exact:true})).toHaveCount(0);
 assert.equal(requestURL.searchParams.get("user_id"),"eq."+owner.id);
 assert.equal(requestURL.searchParams.get("select"),"id,title,due_at");
 assert.equal(requestURL.searchParams.get("limit"),"3");

 await page.route(plannerUrl,route=>route.abort("failed"));
 await page.reload();
 await expect(page.getByText(projectTitle,{exact:true}).first()).toBeVisible({timeout:15000});
 await expect(preview).toHaveCount(0);
 const crew=await browser.newPage(contextOptions);
 let contractorPlannerRequests=0;
 crew.on("request",request=>{if(plannerUrl(new URL(request.url())))contractorPlannerRequests++;});
 await login(contractor,crew);
 await expect(crew.getByRole("heading",{name:"Otvoreni projekti",exact:true})).toBeVisible({timeout:15000});
 await expect(crew.getByRole("region",{name:"Rokovi iz planera"})).toHaveCount(0);
 assert.equal(contractorPlannerRequests,0);
 console.log("PASS: real mobile owner deadlines, overdue/upcoming, max three, no bodies/peer/closed/undated notes, outage nonblocking, contractor makes no planner query.");
}finally{await browser.close();}
