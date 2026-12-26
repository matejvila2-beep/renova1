import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect,devices} from "@playwright/test";
import bundledChromium from "@sparticuz/chromium";
const app=new URL(process.env.APP_URL),api=new URL(process.env.API_URL);
for(const url of [app,api])assert.ok(url.hostname==="127.0.0.1"&&url.protocol==="http:");
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function account(name,role,city){
 const email=randomUUID()+"@renova.invalid", password=randomUUID();
 const {error}=await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city,full_name:name,...(role==="contractor"?{company_name:name,services:["Keramika"],service_areas:[city]}:{})}});
 assert.ifError(error);
 return {email,password};
}
const client=await account("Synthetic client","client","Osijek");
const osijek="Synthetic Osijek contractor",zagreb="Synthetic Zagreb contractor";
await account(osijek,"contractor","Osijek");
await account(zagreb,"contractor","Zagreb");
const browser=await chromium.launch({executablePath:await bundledChromium.executablePath(),args:bundledChromium.args,headless:true});
try{
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium"});
 let writes=0;
 await page.route(url=>url.origin===api.origin&&url.pathname.endsWith("/rpc/create_contractor_inquiry"),route=>{writes++;return route.abort();});
 await page.goto(app.origin+"/prijava?role=client&next=%2Fnovi-projekt");
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(client.email);
 await page.locator('input[type="password"]').fill(client.password);
 await page.locator("form").filter({has:page.locator('input[type="password"]')}).getByRole("button",{name:"Prijavi se",exact:true}).click();
 const city=page.locator("#project-city"),all=page.getByRole("checkbox");
 await city.fill("Osijek",{timeout:20000});
 const first=page.getByRole("checkbox",{name:new RegExp(osijek)});
 await expect(first).toBeVisible({timeout:15000});
 await first.check();
 const remove=page.getByRole("button",{name:"Ukloni primatelja: "+osijek,exact:true});
 await expect(remove).toBeVisible();
 await city.fill("Zagreb");
 await expect(first).toHaveCount(0);
 await expect(page.getByRole("checkbox",{name:new RegExp(zagreb)})).toBeVisible();
 await expect(remove).toBeVisible();
 await expect(page.getByText("Ne prikazuje se u popisu za trenutačni grad.",{exact:true})).toBeVisible();
 await remove.click();
 await expect(remove).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Objavi projekt i izradi plan",exact:true})).toBeVisible();
 await city.fill("Osijek");
 await expect(first).not.toBeChecked();
 assert.equal(writes,0);
 console.log("PASS: real local client; changing city never hides a selected recipient; remove works out of filter, count/action resets, no send.");
}finally{await browser.close();}
