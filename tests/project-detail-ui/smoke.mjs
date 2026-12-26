import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect} from "@playwright/test";

const api=new URL(process.env.API_URL),app=new URL(process.env.APP_URL);
for(const url of [api,app])assert.ok(url.protocol==="http:"&&url.hostname==="127.0.0.1","Disposable loopback only");
const auth={persistSession:false,autoRefreshToken:false};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,{auth});
function ok(r,label){assert.ok(!r.error,label+": "+(r.error?.message||""));return r.data;}
async function account(name,role){
 const email=name.toLowerCase()+"@renova.invalid", password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:name,...(role==="contractor"?{company_name:name,services:["Keramika"],service_areas:["Osijek"]}:{})}}),"Create "+name);
 const db=createClient(api.href,process.env.ANON_KEY,{auth});
 ok(await db.auth.signInWithPassword({email,password}),"GoTrue fixture sign-in "+name);
 return {id:user.id,email,password,db};
}
const owner=await account("ProjectUiOwner","client");
const contractor=await account("ProjectUiContractor","contractor");
const project=ok(await owner.db.from("projects").insert({client_id:owner.id,title:"Synthetic bathroom browser project",property_type:"Kupaonica",city:"Osijek",area_m2:7,status:"open"}).select("id").single(),"Create synthetic project").id;
ok(await owner.db.from("project_tasks").insert({project_id:project,created_by:owner.id,phase:"Keramika",title:"Synthetic project task",weight:1,planned_start:"2026-12-27",planned_end:"2026-12-29",estimated_cost_eur:0}),"Seed visible task");
const quote=ok(await contractor.db.rpc("submit_contractor_quote",{p_project_id:project,p_total_eur:125,p_description:"Synthetic smoke offer",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]}),"Submit synthetic quote");
const path="/projekt/"+project;
const browser=await chromium.launch();
const start=async (account,viewport)=>{
 const context=await browser.newContext({viewport});
 await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const page=await context.newPage();
 await page.goto(new URL("/prijava?next="+encodeURIComponent(path),app).href);
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
 await page.getByLabel("E-mail",{exact:true}).fill(account.email);
 await page.getByLabel("Lozinka",{exact:true}).fill(account.password);
 await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
 await page.waitForURL("**"+path);
 await expect(page.getByRole("heading",{name:"Synthetic bathroom browser project"})).toBeVisible();
 return {page,context};
};
try{
 const client=await start(owner,{width:393,height:852});
 const cl=client.page;
 await expect(cl.locator("#sljedeci-korak")).toHaveText("Jedna ponuda čeka odluku");
 await expect(cl.getByRole("link",{name:"Pregledaj ponude",exact:true})).toHaveAttribute("href","#ponude");
 await cl.locator("#ponude").getByRole("button",{name:"Prihvati",exact:true}).click();
 await expect(cl.getByRole("status").filter({hasText:"Ponuda je prihvaćena."})).toBeVisible();
 await expect(cl.locator("#sljedeci-korak")).toHaveText("Odabran je izvođač");
 await expect(cl.getByRole("link",{name:"Otvori plan radova",exact:true})).toHaveAttribute("href","#plan-radova");
 await expect(cl.getByRole("button",{name:"Označi posao dovršenim"})).toBeVisible();
 await expect(cl.getByRole("button",{name:"Objavi recenziju"})).toHaveCount(0);
 assert.equal(ok(await owner.db.from("quotes").select("status").eq("id",quote).single(),"Accepted persisted").status,"accepted");
 console.log("PASS owner mobile: persisted quote acceptance visibly changes next action and exposes owner-only completion");
 const pro=await start(contractor,{width:1366,height:900});
 const cp=pro.page;
 await expect(cp.locator("#sljedeci-korak")).toHaveText("Klijent je prihvatio tvoju ponudu");
 await expect(cp.locator("#moja-ponuda")).toContainText("Klijent je prihvatio ponudu");
 await expect(cp.getByRole("link",{name:"Otvori plan radova",exact:true})).toHaveAttribute("href","#plan-radova");
 await expect(cp.getByRole("button",{name:"Označi posao dovršenim"})).toHaveCount(0);
 await expect(cp.getByRole("button",{name:"Objavi recenziju"})).toHaveCount(0);
 await expect(cp.locator("#plan-radova").getByText("Synthetic project task")).toBeVisible();
 await expect(cp.locator("#plan-radova").getByRole("checkbox")).toHaveCount(0);
 await pro.context.close();
 console.log("PASS contractor desktop: own accepted offer and read-only task plan; no completion, review or task checkbox");
 await cl.getByRole("button",{name:"Označi posao dovršenim"}).click();
 await expect(cl.locator("#sljedeci-korak")).toHaveText("Projekt je dovršen");
 await expect(cl.getByRole("link",{name:"Otvori recenziju",exact:true})).toHaveAttribute("href","#zavrsetak");
 await expect(cl.locator("#zavrsetak").getByRole("button",{name:"Objavi recenziju"})).toBeVisible();
 await expect(cl.getByRole("button",{name:"Označi posao dovršenim"})).toHaveCount(0);
 assert.equal(ok(await owner.db.from("projects").select("status").eq("id",project).single(),"Completion persisted").status,"completed");
 await client.context.close();
 console.log("PASS completed owner: persisted completion switches to review; no review submitted");
}finally{await browser.close();}
