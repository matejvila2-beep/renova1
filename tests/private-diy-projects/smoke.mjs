import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect,devices} from "@playwright/test";
import packed from "@sparticuz/chromium";

const app=new URL(process.env.APP_URL), api=new URL(process.env.API_URL);
for(const value of [app,api])assert.ok(value.protocol==="http:"&&value.hostname==="127.0.0.1");
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,opts);
const visitor=createClient(api.href,process.env.ANON_KEY,opts);
function ok(result){assert.ok(!result.error,JSON.stringify(result.error));return result.data;}
async function account(role){
 const email=randomUUID()+"@renova.invalid", password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic renovation",...(role==="contractor"?{company_name:"Synthetic contractor",services:["Bojanje"],service_areas:["Osijek"]}:{})}}));
 const db=createClient(api.href,process.env.ANON_KEY,opts);
 ok(await db.auth.signInWithPassword({email,password}));
 return {id:user.id,db,email,password};
}
const owner=await account("client"), other=await account("client"), contractor=await account("contractor");
const anonSession=createClient(api.href,process.env.ANON_KEY,opts);
assert.equal(ok(await anonSession.auth.signInAnonymously()).user.is_anonymous,true);
const browser=await chromium.launch({executablePath:await packed.executablePath(),args:packed.args,headless:true});

async function mobile(){
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR",viewport:{width:360,height:800}});
 await page.context().route("**/*",route=>[app.origin,api.origin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
 return page;
}
async function signIn(page,person){
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(person.email);
 await page.locator('input[type="password"]').fill(person.password);
 await page.locator("form").filter({has:page.locator('input[type="password"]')}).getByRole("button",{name:"Prijavi se",exact:true}).click();
}
const plans="diy_plans", entries="diy_plan_entries";
try{
 const page=await mobile();
 let publicWrites=0, planWrites=0;
 page.on("request",r=>{
  const u=new URL(r.url());
  if(u.origin!==api.origin||!["POST","PATCH","DELETE"].includes(r.method()))return;
  if(/\/rest\/v1\/(projects|project_tasks|project_members|notifications|rpc\/create_contractor_inquiry)$/.test(u.pathname))publicWrites++;
  if(u.pathname==="/rest/v1/diy_plans")planWrites++;
 });
 await page.goto(app.origin+"/novi-projekt");
 const market=page.getByRole("link",{name:"Pripremi upit izvođačima",exact:true});
 await market.click();
 assert.equal(new URL(page.url()).hash,"#upit-izvodacima");
 await expect(page.getByLabel("U kojem je gradu projekt?")).toBeVisible();
 await page.getByText("Opseg radova (neobavezno)",{exact:false}).click();
 await page.getByLabel("Okvirna površina (m²)").fill("4,5");
 await page.getByRole("link",{name:"Radim sam Započni privatni projekt",exact:true}).click();
 await page.waitForURL(u=>u.pathname==="/prijava"&&u.searchParams.get("next")==="/moji-planovi?surface=4.5");
 await signIn(page,owner);
 const title=page.getByLabel("Naziv privatnog projekta",{exact:true});
 await title.fill("Synthetic private bathroom",{timeout:20000});
 await page.getByLabel("Moj budžet (€)").fill("1000");
 await page.getByLabel("Moje željeno trajanje (dani)").fill("10");
 await expect(page.getByLabel("Površina (m²)")).toHaveValue("4,5");
 await expect(page.getByLabel("Površina (m²)")).toBeVisible();
 await page.getByLabel("Moja niža procjena (€)").fill("200");
 await page.getByLabel("Moja viša procjena (€)").fill("100");
 await page.getByRole("button",{name:"Kreiraj privatni projekt",exact:true}).click();
 await expect(page.getByRole("alert").filter({hasText:"oba iznosa"})).toBeVisible();
 assert.equal(planWrites,0);
 await page.getByLabel("Moja viša procjena (€)").fill("300");
 await page.getByLabel("Scenarij za preporučeno trajanje").selectOption("bath-standard");
 await page.getByRole("button",{name:"Kreiraj privatni projekt",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Synthetic private bathroom",exact:true})).toBeVisible({timeout:20000});
 assert.equal(planWrites,1);
 const id=new URL(page.url()).pathname.split("/").pop();
 const owned=ok(await owner.db.from(plans).select("*").eq("id",id).single());
 assert.equal(owned.owner_id,owner.id);
 assert.equal(owned.area_m2,4.5);
 assert.equal(owned.target_days,10);
 assert.equal(owned.estimate_min_eur,200);
 await expect(page.getByText("14–28 dana",{exact:true})).toBeVisible();
 await expect(page.getByText("10 dana",{exact:true})).toBeVisible();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));

 const rows=page.getByRole("region",{name:"Radni prostor"});
 async function createEntry(name,details,{cost}={}){
  await rows.getByLabel("Naziv stavke",{exact:true}).fill(name);
  if(details)await rows.getByLabel("Detalji (neobavezno)",{exact:true}).fill(details);
  if(cost)await rows.getByLabel("Iznos (€)",{exact:true}).fill(cost);
  await rows.getByRole("button",{name:"Spremi stavku",exact:true}).click();
  await expect(rows.getByRole("listitem").filter({hasText:name})).toBeVisible();
 }
 async function tab(name){await rows.getByRole("button",{name,exact:true}).click();}
 await createEntry("Synthetic task");
 await rows.getByRole("checkbox",{name:"Synthetic task",exact:true}).click();
 await expect(rows.getByRole("checkbox",{name:"Synthetic task",exact:true})).toBeChecked();
 await expect(page.getByText("1 / 1",{exact:true})).toBeVisible();
 await tab("Bilješke");
 await createEntry("Synthetic note","Measurements remain private.");
 await tab("Poteškoće");
 await createEntry("Synthetic issue","Need to check the substrate.");
 assert.equal(ok(await owner.db.rpc("diy_plan_totals",{wanted_plan:id}).single()).open_issues,1);
 await rows.getByRole("checkbox",{name:"Synthetic issue",exact:true}).click();
 await expect(rows.getByRole("checkbox",{name:"Synthetic issue",exact:true})).toBeChecked();
 await tab("Troškovi");
 await createEntry("Synthetic receipt","Booked then paid.",{cost:"125,50"});
 const receipt=rows.getByRole("listitem").filter({hasText:"Synthetic receipt"});
 await expect(receipt).toContainText("Dogovoreno, neplaćeno");
 const booked=ok(await owner.db.rpc("diy_plan_totals",{wanted_plan:id}).single());
 assert.equal(Number(booked.paid_eur),0);
 assert.equal(Number(booked.booked_eur),125.5);
 await receipt.getByRole("button",{name:"Uredi",exact:true}).click();
 await rows.getByLabel("Stanje troška",{exact:true}).selectOption("paid");
 await rows.getByRole("button",{name:"Spremi izmjene",exact:true}).click();
 await expect(receipt).toContainText("Plaćeno");
 const sums=ok(await owner.db.rpc("diy_plan_totals",{wanted_plan:id}).single());
 assert.deepEqual([sums.tasks_total,sums.tasks_done,sums.open_issues,Number(sums.paid_eur),Number(sums.booked_eur)],[1,1,0,125.5,0]);
 const ownedEntries=ok(await owner.db.from(entries).select("id,owner_id,kind").eq("plan_id",id));
 assert.equal(ownedEntries.length,4);
 assert.ok(ownedEntries.every(e=>e.owner_id===owner.id));
 const task=ownedEntries.find(row=>row.kind==="task");
 for(const person of [other,contractor]){
  assert.deepEqual(ok(await person.db.from(plans).select("id").eq("id",id)),[]);
  assert.deepEqual(ok(await person.db.from(entries).select("id").eq("plan_id",id)),[]);
  assert.deepEqual(ok(await person.db.rpc("diy_plan_totals",{wanted_plan:id})),[]);
  assert.deepEqual(ok(await person.db.from(entries).update({title:"Wrong owner"}).eq("id",task.id).select("id")),[]);
  assert.deepEqual(ok(await person.db.from(entries).delete().eq("id",task.id).select("id")),[]);
  assert.ok((await person.db.from(entries).insert({plan_id:id,kind:"task",title:"Foreign plan"})).error);
 }
 assert.ok((await other.db.from(plans).insert({owner_id:owner.id,title:"Forged owner"})).error);
 assert.ok((await contractor.db.from(plans).insert({title:"Contractor may not create here"})).error);
 assert.ok((await anonSession.from(plans).insert({title:"Anonymous may not create here"})).error);
 assert.deepEqual(ok(await anonSession.from(plans).select("id").eq("id",id)),[]);
 assert.ok((await visitor.from(plans).select("id")).error);
 assert.ok((await visitor.rpc("diy_plan_totals",{wanted_plan:id})).error);
 assert.ok((await owner.db.from(entries).update({plan_id:randomUUID()}).eq("id",task.id)).error);
 assert.deepEqual(ok(await owner.db.from("projects").select("id")),[]);
 assert.deepEqual(ok(await contractor.db.from("projects").select("id").eq("status","open")),[]);
 assert.deepEqual(ok(await owner.db.from("notifications").select("id")),[]);
 assert.equal(publicWrites,0);

 await page.goto(app.origin+"/dashboard");
 const shortcuts=page.getByRole("navigation",{name:"Brzi alati za renovaciju"});
 await expect(shortcuts.getByRole("link",{name:"Privatni planer",exact:true})).toHaveAttribute("href","/privatni-planer");
 await shortcuts.getByRole("link",{name:"Moji privatni planovi",exact:true}).click();
 await page.getByRole("link",{name:/Synthetic private bathroom/}).click();
 await expect(page.getByRole("heading",{name:"Synthetic private bathroom",exact:true})).toBeVisible();
 await expect(rows.getByRole("checkbox",{name:"Synthetic task",exact:true})).toBeChecked();
 await page.getByText("Uredi naziv, budžet i trajanje",{exact:true}).click();
 await page.getByLabel("Ima vlage, novog klasičnog estriha ili nepoznanica u podlozi").check();
 await page.getByRole("button",{name:"Spremi postavke projekta",exact:true}).click();
 await expect(page.getByText("Nema pouzdanog raspona",{exact:true})).toBeVisible();

 for(const [person,expected] of [[other,"Privatni projekt nije dostupan."],[contractor,"Privatni projekti dostupni su klijentskim računima."]]){
  const outsider=await mobile();
  await outsider.goto(app.origin+"/moji-planovi/"+id);
  await outsider.waitForURL(u=>u.pathname==="/prijava"&&u.searchParams.get("next")==="/moji-planovi/"+id);
  await signIn(outsider,person);
  await expect(outsider.getByRole("alert").filter({hasText:expected})).toHaveText(expected,{timeout:20000});
  await expect(outsider.getByRole("heading",{name:"Synthetic private bathroom",exact:true})).toHaveCount(0);
  await outsider.close();
 }
 console.log("PASS private DIY: public choice and guest return, mobile CRUD for four kinds, isolated own duration and paid/booked totals, no writes into marketplace, owner-only RLS incl invoker totals.");
}finally{await browser.close();}
