import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect,devices} from "@playwright/test";
import packed from "@sparticuz/chromium";
const app=new URL(process.env.APP_URL), api=new URL(process.env.API_URL);
for(const value of [app,api])assert.ok(value.protocol==="http:"&&value.hostname==="127.0.0.1");
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,opts);
function ok(result){assert.ok(!result.error,JSON.stringify(result.error));return result.data;}
async function account(){
 const email=randomUUID()+"@renova.invalid",password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role:"client",city:"Osijek",full_name:"Synthetic calculator transfer"}}));
 const db=createClient(api.href,process.env.ANON_KEY,opts);ok(await db.auth.signInWithPassword({email,password}));
 return {user,db,email,password};
}
const owner=await account(), other=await account();
const existing=ok(await owner.db.from("diy_plans").insert({title:"Synthetic existing plan"}).select("id").single());
ok(await owner.db.from("diy_plan_entries").insert({plan_id:existing.id,kind:"note",title:"Existing note",body:"Keep me."}));
const browser=await chromium.launch({executablePath:await packed.executablePath(),args:packed.args,headless:true});
const bench={id:randomUUID(),category:"Podovi",item_name:"Sintetička ugradnja podnih pločica",unit:"m²",region:"Osijek",price_min_eur:789,price_max_eur:999,
 scope:"Synthetic isolated fixture",includes:[],excludes:[],source_name:"Synthetic source",source_url:"https://fixture.invalid/catalogue",source_type:"public",observed_on:"2026-01-01",valid_until:null,confidence:"medium",sample_count:3,price_is_floor:false};
let publicWrites=0,taskWrites=0;
async function mobile(){
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR",viewport:{width:360,height:800}});
 await page.context().route("**/*",route=>{
  const u=new URL(route.request().url());
  if(u.origin===app.origin&&u.pathname==="/api/local-prices"&&route.request().method()==="GET")return route.fulfill({json:[bench]});
  return [app.origin,api.origin].includes(u.origin)?route.continue():route.abort();
 });
 page.on("request",r=>{
  const u=new URL(r.url());
  if(u.origin!==api.origin||!["POST","PATCH","DELETE"].includes(r.method()))return;
  if(/\/rest\/v1\/(projects|project_tasks|project_members|notifications|rpc\/create_contractor_inquiry)$/.test(u.pathname))publicWrites++;
  if(u.pathname==="/rest/v1/diy_plan_entries")taskWrites++;
 });
 return page;
}
async function calculate(page){
 await page.goto(app.origin+"/kalkulator?city=Osijek");
 await page.getByLabel("Količina (m²)",{exact:true}).fill("4,5");
 await page.getByRole("button",{name:/Dodaj u procjenu/}).click();
 await expect(page.getByRole("region",{name:"Nastavi s procjenom"})).toBeVisible();
}
async function signIn(page){
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(owner.email);
 await page.locator('input[type="password"]').fill(owner.password);
 await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
}
const line=/Sintetička ugradnja podnih pločica.*4,5 m²/;
try{
 const page=await mobile();
 await calculate(page);
 await page.getByRole("button",{name:"Spremi u privatni projekt",exact:true}).click();
 await page.waitForURL(u=>u.pathname==="/prijava"&&u.searchParams.get("next")?.startsWith("/moji-planovi?iz=kalkulator&prijenos="));
 const privateUrl=new URL(page.url()).searchParams.get("next");
 assert.ok(!privateUrl.includes("4.5")&&!privateUrl.includes("pločica"));
 await signIn(page);
 const choose=page.getByRole("region",{name:"Odaberi privatni projekt"});
 await expect(choose).toBeVisible();
 await choose.getByText("Pregled popisa (1)",{exact:true}).click();
 await expect(choose.getByRole("listitem")).toHaveText(line);
 await page.getByRole("link",{name:/^Synthetic existing plan/}).click();
 const review=page.getByRole("region",{name:"Dodaj radove u ovaj privatni projekt"});
 await expect(review).toBeVisible();
 assert.equal(taskWrites,0);
 await review.getByRole("button",{name:"Dodaj kao privatne zadatke",exact:true}).click();
 await expect(page.getByRole("checkbox",{name:bench.item_name,exact:true})).toBeVisible();
 assert.equal(taskWrites,1);
 assert.equal(new URL(page.url()).search,"");
 const rows=ok(await owner.db.from("diy_plan_entries").select("kind,title,body,expense_eur").eq("plan_id",existing.id));
 assert.equal(rows.length,2);
 assert.ok(rows.some(x=>x.title==="Existing note"&&x.body==="Keep me."));
 const task=rows.find(x=>x.kind==="task");
 assert.equal(task.title,bench.item_name);
 assert.match(task.body,/4,5 m²/);
 assert.equal(task.expense_eur,null);
 assert.deepEqual(ok(await other.db.from("diy_plan_entries").select("id").eq("plan_id",existing.id)),[]);
 await page.reload();
 await expect(page.getByRole("checkbox",{name:bench.item_name,exact:true})).toBeVisible();
 await expect(review).toHaveCount(0);
 assert.equal(taskWrites,1);

 await calculate(page);
 await page.getByRole("button",{name:"Spremi u privatni projekt",exact:true}).click();
 await page.getByLabel("Naziv privatnog projekta",{exact:true}).fill("Synthetic new plan");
 await page.getByRole("button",{name:"Kreiraj privatni projekt",exact:true}).click();
 await expect(review).toBeVisible();
 assert.equal(taskWrites,1);
 await review.getByRole("button",{name:"Dodaj kao privatne zadatke",exact:true}).click();
 await expect(page.getByRole("checkbox",{name:bench.item_name,exact:true})).toBeVisible();
 assert.equal(taskWrites,2);

 const inquiry=await mobile();
 await calculate(inquiry);
 await inquiry.getByRole("button",{name:"Pripremi upit izvođaču",exact:true}).click();
 await inquiry.waitForURL(u=>u.pathname==="/novi-projekt"&&u.searchParams.get("iz")==="kalkulator");
 const inquiryUrl=await inquiry.url();
 assert.ok(!inquiryUrl.includes("pločica")&&!inquiryUrl.includes("4.5"));
 const preview=inquiry.getByRole("region",{name:"Pregled radova za upit"});
 await expect(preview).toBeVisible();
 await expect(preview.getByRole("button",{name:"Dodaj radove u opis upita"})).toHaveCount(0);
 await inquiry.getByRole("link",{name:/Već imaš račun/}).click();
 await signIn(inquiry);
 const desc=inquiry.getByLabel("Opis radova",{exact:true});
 await expect(desc).toHaveValue("");
 await desc.fill("Moja ručna napomena.");
 await preview.getByRole("button",{name:"Dodaj radove u opis upita",exact:true}).click();
 await expect(desc).toHaveValue("Moja ručna napomena.\n\nRadovi i količine iz kalkulatora:\n• "+bench.item_name+" · 4,5 m²");
 await expect(inquiry.getByRole("button",{name:/Objavi projekt i izradi plan/})).toBeVisible();
 assert.equal(publicWrites,0);
 assert.deepEqual(ok(await owner.db.from("projects").select("id")),[]);
 assert.deepEqual(ok(await owner.db.from("notifications").select("id")),[]);
 const noTransfer=await mobile();
 await noTransfer.goto(inquiryUrl);
 await expect(noTransfer.getByRole("status").filter({hasText:"Popis više nije dostupan"})).toBeVisible();
 await expect(noTransfer.getByRole("region",{name:"Pregled radova za upit"})).toHaveCount(0);
 await page.route(url=>url.origin===api.origin&&url.pathname==="/rest/v1/contractor_profiles",route=>route.request().method()==="GET"?route.fulfill({json:[]}):route.fallback());
 await page.goto(app.origin+"/novi-projekt?pilot=osijek-kupaonica&room=Kupaonica&start=flex&area=5%2C5");
 await expect(page.getByLabel("Naziv projekta",{exact:true})).toHaveValue("Adaptacija kupaonice u Osijeku");
 await expect(page.getByText("Na Renovi još nema profila izvođača za ovaj grad.",{exact:true})).toBeVisible();
 await expect(page.getByText("Objavit ćeš otvoren projekt. Nijedan izvođač neće dobiti izravni upit.",{exact:true})).toBeVisible();
 await page.getByLabel("Naziv projekta",{exact:true}).fill("Sintetički pilot bez objave");
 await page.getByLabel("Opis radova",{exact:true}).fill("Uređeni opis ostaje samo u nacrtu.");
 await page.getByRole("link",{name:"Idi na spremanje nacrta"}).click();
 await page.getByRole("button",{name:"Spremi nacrt",exact:true}).click();
 await expect(page.getByRole("status").filter({hasText:"Nacrt je spremljen samo u ovoj kartici."})).toBeVisible();
 await page.goto(app.origin+"/novi-projekt");
 await page.getByRole("button",{name:"Učitaj nacrt",exact:true}).click();
 await expect(page.getByLabel("Naziv projekta",{exact:true})).toHaveValue("Sintetički pilot bez objave");
 await expect(page.getByLabel("Opis radova",{exact:true})).toHaveValue("Uređeni opis ostaje samo u nacrtu.");
 await expect(page.getByLabel("Površina m²",{exact:true})).toHaveValue("5.5");
 assert.equal(publicWrites,0);
 console.log("PASS dual calculator handoff with 4,5 m², real mobile sign-in, existing/new private plans, isolated tasks, edited inquiry, no automatic publication.");
}finally{await browser.close();}
