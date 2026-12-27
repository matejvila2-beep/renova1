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

async function project(owner,title,property_type){
 return ok(await owner.db.from("projects").insert({client_id:owner.id,title,property_type,city:"Osijek",area_m2:7,budget_eur:1200,description:"Synthetic private description "+randomUUID(),status:"open"}).select("id,description").single(),"Create synthetic project");
}
const owner=await account("PremiumDemoOwner","client");
const contractor=await account("PremiumDemoContractor","contractor");
const otherClient=await account("PremiumDemoOtherClient","client");
const otherContractor=await account("PremiumDemoOtherContractor","contractor");
const title="Synthetic premium owner "+randomUUID();
const bath=await project(owner,title,"Kupaonica");
const kitchen=await project(owner,"Synthetic owner kitchen","Kuhinja");
const route=app.origin+"/projekt/"+bath.id;
const quote=ok(await contractor.db.rpc("submit_contractor_quote",{p_project_id:bath.id,p_total_eur:125,p_description:"Synthetic only",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]}),"Synthetic contractor quote");
const browser=await chromium.launch();

async function session(actor){
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const page=await context.newPage();
 page.on("response",response=>{const url=new URL(response.url());if(url.origin===api.origin&&url.pathname.startsWith("/rest/v1/")&&response.status()>=400)console.log("Local PostgREST",url.pathname,response.status());});
 if(actor){
  await page.goto(app.origin+"/prijava?mode=login&next=%2Fdashboard");
  await page.getByLabel("E-mail",{exact:true}).fill(actor.email);
  await page.getByLabel("Lozinka",{exact:true}).fill(actor.password);
  await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
  await page.waitForURL("**/dashboard");
 }
 return page;
}

const demo=page=>page.getByRole("link",{name:"Otvori ogledni Premium projekt",exact:true});
try {
 const own=await session(owner);
 await own.goto(route);
 await expect(own.getByRole("heading",{name:title,exact:true})).toBeVisible({timeout:15000});
 await expect(demo(own)).toBeVisible();
 await expect(demo(own)).toHaveAttribute("href","/premium-projekt-proba");
 await demo(own).click();
 await expect(own).toHaveURL(app.origin+"/premium-projekt-proba");
 assert.equal(new URL(own.url()).search,"");
 await expect(own.getByRole("heading",{name:"Kupaonica, od plana do odluke.",exact:true})).toBeVisible();
 await expect(own.getByText(/izmišljeni podaci, bez prijave i naplate/)).toBeVisible();
 for(const marker of [bath.id,bath.description,title]){
  assert.ok(!(await own.locator("body").innerText()).includes(marker),"Demo must not reveal live project context");
 }
 await own.goto(app.origin+"/projekt/"+kitchen.id);
 await expect(own.getByRole("heading",{name:"Synthetic owner kitchen",exact:true})).toBeVisible({timeout:15000});
 await expect(demo(own)).toHaveCount(0);

 const other=await session(otherClient);
 await other.goto(route);
 await expect(other.getByRole("heading",{name:"Projekt nije dostupan",exact:true})).toBeVisible({timeout:15000});
 await expect(demo(other)).toHaveCount(0);

 // A contractor can view an open marketplace listing without becoming its owner.
 const marketplace=await session(otherContractor);
 await marketplace.goto(route);
 await expect(marketplace.getByRole("heading",{name:title,exact:true})).toBeVisible({timeout:15000});
 await expect(demo(marketplace)).toHaveCount(0);

 ok(await owner.db.from("quotes").update({status:"accepted"}).eq("id",quote).select("id").single(),"Assign synthetic contractor");
 const assigned=await session(contractor);
 await assigned.goto(route);
 await expect(assigned.getByRole("heading",{name:title,exact:true})).toBeVisible({timeout:15000});
 await expect(demo(assigned)).toHaveCount(0);
 console.log("PASS authenticated mobile preview: only bathroom project owner sees Premium demo link; hidden from another client, marketplace contractor, assigned contractor and kitchen owner. Destination has no project data or parameters.");
} finally {
 await browser.close();
}
