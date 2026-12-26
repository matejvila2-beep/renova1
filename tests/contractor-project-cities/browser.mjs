import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect,devices} from "@playwright/test";
const app=new URL(process.env.APP_URL), api=new URL(process.env.API_URL);
for(const value of [app,api])assert.ok(value.protocol==="http:"&&value.hostname==="127.0.0.1");
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,opts);
function ok(result){assert.ok(!result.error,JSON.stringify(result.error));return result.data;}
async function account(role, areas=["Osijek","đakovo"]){
 const email=randomUUID()+"@renova.invalid", password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic dashboard tester",...(role==="contractor"?{company_name:"Synthetic painter",services:["Bojanje"],service_areas:areas}:{})}}));
 const db=createClient(api.href,process.env.ANON_KEY,opts);
 ok(await db.auth.signInWithPassword({email,password}));
 return {id:user.id,db,email,password};
}
const contractor=await account("contractor");
const owner=await account("client");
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
try {
 const page=await browser.newPage(contextOptions);
 await login(contractor,page);
 const empty=page.getByRole("heading",{name:"Trenutačno nema novih projekata za ponudu."});
 const cities=page.getByRole("combobox",{name:"Grad",exact:true});
 await expect(empty).toBeVisible({timeout:15000});
 await expect(page.getByRole("link",{name:/Pogledaj javni profil/})).toHaveAttribute("href","/izvodac/"+contractor.id);
 await expect(cities).toHaveCount(0);

 async function project(title,city,status="open"){
  return ok(await owner.db.from("projects").insert({client_id:owner.id,title,property_type:"Kupaonica",city,area_m2:7,status}).select("id").single());
 }
 const home=await project("Synthetic Osijek bathroom","Osijek");
 await project("Synthetic Dakovo bathroom","Đakovo");
 const away=await project("Synthetic Split bathroom","Split");
 await page.reload();
 const heading=title=>page.getByRole("heading",{name:title,exact:true});
 const osijek=heading("Synthetic Osijek bathroom"), dakovo=heading("Synthetic Dakovo bathroom"), split=heading("Synthetic Split bathroom");
 await expect(osijek).toBeVisible({timeout:15000});
 await expect(dakovo).toBeVisible();
 await expect(split).toBeVisible();
 await expect(cities).toHaveValue("Sve");
 await cities.selectOption({label:"Gradovi iz mog profila"});
 await expect(osijek).toBeVisible();
 await expect(dakovo).toBeVisible();
 await expect(split).toHaveCount(0);
 await expect(page.locator('a[href="/projekt/'+home.id+'"]')).toBeVisible();
 await page.getByRole("textbox",{name:"Pretraži projekte"}).fill("unmatched");
 await expect(page.getByText("Nema projekata za odabrane filtre.",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Očisti filtre"}).click();
 await expect(cities).toHaveValue("Sve");
 await expect(split).toBeVisible();
 await cities.selectOption({label:"Split"});
 await expect(split).toBeVisible();
 await expect(osijek).toHaveCount(0);
 // A different contractor with no matching work cities can restore the full list.
 const nonlocal=await account("contractor",["Zagreb"]);
 const remotePage=await browser.newPage(contextOptions);
 await login(nonlocal,remotePage);
 const remoteCities=remotePage.getByRole("combobox",{name:"Grad",exact:true});
 await expect(remotePage.locator('a[href="/projekt/'+away.id+'"]')).toBeVisible({timeout:15000});
 await remoteCities.selectOption({label:"Gradovi iz mog profila"});
 await expect(remotePage.getByText("Nema otvorenih projekata u gradovima iz tvog profila.",{exact:true})).toBeVisible();
 await expect(remotePage.getByRole("heading",{name:"Trenutačno nema novih projekata za ponudu."})).toHaveCount(0);
 await remotePage.getByRole("button",{name:"Očisti filtre"}).click();
 await expect(remotePage.locator('a[href="/projekt/'+away.id+'"]')).toBeVisible();
 console.log("PASS: real signed-in mobile contractor, profile empty action, all rows by default, opt-in saved area scope, search and explicit city still work, filtered empty stays distinct.");
}finally{await browser.close();}
