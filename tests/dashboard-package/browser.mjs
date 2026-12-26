import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect} from "@playwright/test";

const api=new URL(process.env.API_URL);
const app=new URL(process.env.APP_URL);
for(const url of [api,app])assert.ok(url.protocol==="http:"&&["127.0.0.1","localhost"].includes(url.hostname),"Disposable loopback only");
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

const client=await account("PackageClient","client");
const contractor=await account("PackageContractor","contractor");
const legacy=await account("PackageLegacy","contractor");
const title="Synthetic visible project for plan smoke";
await project(client,title,"open");
assert.match(legacy.id,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
execFileSync("docker",["exec","-i","supabase_db_renova-dashboard-ui","psql","-X","-q","-U","postgres","-v","ON_ERROR_STOP=1"],{
 input:`update public.contractor_subscriptions set plan='pro',status='active',billing_interval='month' where contractor_id='${legacy.id}';`,
 stdio:["pipe","ignore","inherit"]
});
const browser=await chromium.launch();
const start=async(person)=>{
 const context=await browser.newContext({viewport:{width:393,height:852}});
 await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const page=await context.newPage();
 await page.goto(new URL("/prijava?mode=login&next=%2Fdashboard",app).href);
 await page.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
 await page.getByLabel("E-mail",{exact:true}).fill(person.email);
 await page.getByLabel("Lozinka",{exact:true}).fill(person.password);
 await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
 await page.waitForURL("**/dashboard");
 return {page,context,card:page.getByRole("region",{name:"Moj paket"})};
};
try{
 const c=await start(client);
 await expect(c.card).toContainText("Dostupno bez pretplate");
 await expect(c.card.getByRole("link",{name:"Pogledaj dostupno za klijente"})).toHaveAttribute("href","/pretplata?audience=client");
 await c.card.getByText("Što je planirano za Premium?").click();
 await expect(c.card).toContainText("kalkulator po fazama i izvoz");
 await expect(c.card).toContainText("Kupnja nije dostupna");
 await expect(c.card).not.toContainText("Trenutni paket:");
 await expect(c.card.getByText("Što donosi Pro?")).toHaveCount(0);
 await expect(c.page.getByRole("heading",{name:title})).toBeVisible();
 await c.context.close();
 const p=await start(contractor);
 await expect(p.card.getByRole("status")).toHaveText("Trenutni paket: Besplatno");
 await expect(p.card.getByRole("link",{name:"Prikaži pakete za izvođače"})).toHaveAttribute("href","/pretplata");
 await p.card.getByText("Što donosi Pro?").click();
 await expect(p.card).toContainText("privatni predlošci");
 await expect(p.card).toContainText("Kupnja još nije dostupna");
 await expect(p.card.getByText("Što je planirano za Premium?")).toHaveCount(0);
 await expect(p.card.getByRole("link")).toHaveCount(1);
 await p.page.route(api.origin+"/rest/v1/contractor_subscriptions?**",route=>route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({message:"Disposable outage"})}));
 await p.page.reload();
 await expect(p.card.getByRole("status")).toHaveText("Ne možemo potvrditi koji je paket na tvom računu.");
 await expect(p.page.getByRole("heading",{name:title})).toBeVisible();
 await p.context.close();
 const l=await start(legacy);
 await expect(l.card.getByRole("status")).toHaveText("Ne možemo potvrditi koji je paket na tvom računu.");
 await expect(l.card).not.toContainText("Trenutni paket:");
 await l.context.close();
 console.log("Passed genuine Croatian mobile package cards: separate client/contractor features, verified free only, safe legacy/failed entitlement lookup, project data retained, no buy link.");
}finally{await browser.close();}
