import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {chromium,devices,expect} from "@playwright/test";
import {createClient} from "@supabase/supabase-js";

const app=new URL(process.env.APP_URL), api=new URL(process.env.API_URL);
for(const value of [app,api])assert.ok(value.protocol==="http:"&&value.hostname==="127.0.0.1");
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,opts);
const id=randomUUID(),email=id+"@renova.invalid",password=randomUUID();
function ok(res){assert.ok(!res.error,JSON.stringify(res.error));return res.data;}
const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,
 user_metadata:{role:"contractor",city:"Osijek",full_name:"Synthetic contractor",
 company_name:"Synthetic renovations",services:["Keramika"],service_areas:["Osijek"]}}));
const own=createClient(api.href,process.env.ANON_KEY,opts);
ok(await own.auth.signInWithPassword({email,password}));
ok(await own.from("contractor_profiles").update({portfolio_paths:[user.id+"/portfolio/test-a.png",user.id+"/portfolio/test-b.png"]}).eq("user_id",user.id).select("user_id").single());
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR"});
 await ctx.route("**/*",route=>[app.origin,api.origin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
 const page=await ctx.newPage();
 await page.goto(app.origin+"/prijava?mode=login&role=contractor&next=%2Fizvodac-profil%3Fpotvrda%3Duspjeh%23contractor-city");
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(email);
 await page.locator('input[type="password"]').fill(password);
 await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Profil izvođača"})).toBeVisible();
 const city=page.getByLabel("Matični grad",{exact:true});
 await expect(city).toHaveValue("Osijek",{timeout:20000});
 await expect(page.getByRole("status").filter({hasText:"E-mail adresa uspješno je potvrđena"})).toBeVisible();
 await expect(page.getByText("2 / 12 spremljeno")).toBeVisible();
 await expect(page.getByRole("link",{name:/Pogledaj javni profil/})).toHaveAttribute("href","/izvodac/"+user.id);

 const tips=page.locator("summary").filter({hasText:"Savjeti za dovršavanje profila"});
 const tipText=page.getByText("Pokaži završene projekte.",{exact:false});
 await expect(tipText).toBeHidden();
 await tips.focus();
 await page.keyboard.press("Enter");
 await expect(tipText).toBeVisible();
 await tips.click();
 await expect(tipText).toBeHidden();

 const gallery=page.locator("summary").filter({hasText:"Spremljene fotografije"});
 await expect(gallery).toContainText("(2)");
 await expect(page.getByRole("button",{name:"Ukloni fotografiju"}).first()).toBeHidden();
 await expect(page.getByLabel(/Galerija završenih radova/)).toBeVisible();
 await page.getByRole("link",{name:"Uredi galeriju",exact:true}).click();
 await expect(gallery.locator("..")).toHaveAttribute("open","");
 const remove=page.getByRole("button",{name:"Ukloni fotografiju"}).first();
 await remove.click();
 await gallery.click();
 await expect(gallery).toContainText("(1) · 1 za uklanjanje");
 await gallery.click();
 await page.getByRole("button",{name:"Vrati fotografiju"}).click();
 await expect(gallery).toContainText("(2)");
 await gallery.click();
 await expect(page.getByRole("button",{name:"Ukloni fotografiju"}).first()).toBeHidden();

 const website=page.getByLabel("Web stranica (nije obavezno)",{exact:true});
 const save=page.getByRole("button",{name:"Spremi profil izvođača",exact:true});
 await website.fill("ftp://example.invalid");
 await save.click();
 await expect(page.getByRole("status").filter({hasText:"Web adresa mora počinjati"})).toBeVisible();
 await website.fill("https://example.invalid");
 const description=page.getByLabel("Opiši svoj posao",{exact:true});
 await description.fill("Synthetic profile update");
 await save.click();
 await expect(page.getByRole("status").filter({hasText:"Profil izvođača i fotografije uspješno su spremljeni"})).toBeVisible();
 const saved=ok(await own.from("contractor_profiles").select("description,portfolio_paths").eq("user_id",user.id).single());
 assert.equal(saved.description,"Synthetic profile update");
 assert.equal(saved.portfolio_paths.length,2);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"mobile width");
 console.log("PASS compact private contractor profile: real isolated sign-in, visible progress, keyboard tips, reversible gallery, validation and save.");
}finally{await browser.close();}
