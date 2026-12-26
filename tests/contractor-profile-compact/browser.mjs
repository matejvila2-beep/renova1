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
 await expect(page.getByRole("status").filter({hasText:"Profil izvođača uspješno je spremljen."})).toBeVisible();
 const saved=ok(await own.from("contractor_profiles").select("description,portfolio_paths").eq("user_id",user.id).single());
 assert.equal(saved.description,"Synthetic profile update");
 assert.equal(saved.portfolio_paths.length,2);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"mobile width");
 const freshEmail=randomUUID()+"@renova.invalid",freshPassword=randomUUID();
 const {user:fresh}=ok(await ops.auth.admin.createUser({email:freshEmail,password:freshPassword,email_confirm:true,
  user_metadata:{role:"contractor",city:"Osijek",full_name:"Synthetic first profile"}}));
 const freshOwn=createClient(api.href,process.env.ANON_KEY,opts);
 ok(await freshOwn.auth.signInWithPassword({email:freshEmail,password:freshPassword}));
 // Model an older account with signup metadata but no contractor row, without expanding database grants.
 ok(await freshOwn.auth.updateUser({data:{company_name:"Synthetic first contractor",
  services:["Keramika","Vodoinstalacije"],service_areas:["Osijek","Đakovo"]}}));
 const freshCtx=await browser.newContext({...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR"});
 await freshCtx.route("**/*",route=>[app.origin,api.origin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
 const freshPage=await freshCtx.newPage();
 await freshPage.goto(app.origin+"/prijava?mode=login&role=contractor&next=%2Fizvodac-profil");
 await freshPage.getByRole("button",{name:"Prijava",exact:true}).click();
 await freshPage.locator('input[type="email"]').fill(freshEmail);
 await freshPage.locator('input[type="password"]').fill(freshPassword);
 await freshPage.getByRole("button",{name:"Prijavi se",exact:true}).click();
 const firstCompany=freshPage.getByLabel("Naziv obrta ili tvrtke",{exact:true});
 await expect(firstCompany).toHaveValue("Synthetic first contractor",{timeout:20000});
 await expect(freshPage.getByLabel("Matični grad",{exact:true})).toHaveValue("Osijek");
 await expect(freshPage.getByLabel("Usluge (odvoji zarezima)",{exact:true})).toHaveValue("Keramika, Vodoinstalacije");
 await expect(freshPage.getByLabel("Ostali gradovi i područja rada (odvoji zarezima)",{exact:true})).toHaveValue("Đakovo");
 await expect(freshPage.getByRole("link",{name:/Pogledaj javni profil/})).toHaveCount(0);
 assert.equal(ok(await freshOwn.from("contractor_profiles").select("user_id").eq("user_id",fresh.id).maybeSingle()),null);
 await firstCompany.fill("Synthetic edited contractor");
 await freshPage.getByRole("button",{name:"Spremi prvi profil",exact:true}).click();
 await expect(freshPage.getByRole("status").filter({hasText:"Profil izvođača uspješno je spremljen."})).toBeVisible();
 await expect(freshPage.getByRole("link",{name:/Pogledaj javni profil/})).toHaveAttribute("href","/izvodac/"+fresh.id);
 const firstSaved=ok(await freshOwn.from("contractor_profiles").select("company_name,services,service_areas").eq("user_id",fresh.id).single());
 assert.equal(firstSaved.company_name,"Synthetic edited contractor");
 assert.deepEqual(firstSaved.services,["Keramika","Vodoinstalacije"]);
 assert.deepEqual(firstSaved.service_areas,["Osijek","Đakovo"]);
 await freshPage.reload();
 await expect(firstCompany).toHaveValue("Synthetic edited contractor");
 await expect(freshPage.getByRole("button",{name:"Spremi prvi profil",exact:true})).toHaveCount(0);
 assert.ok(await freshPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"mobile width on first profile");
 console.log("PASS first contractor profile: prefill from signup, no automatic publication, optional media, saved data beats signup.");
 console.log("PASS compact private contractor profile: real isolated sign-in, visible progress, keyboard tips, reversible gallery, validation and save.");
}finally{await browser.close();}
