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
async function account(role){
 const email=randomUUID()+"@renova.invalid", password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:"Synthetic planner",...(role==="contractor"?{company_name:"Synthetic painter",services:["Bojanje"],service_areas:["Osijek"]}:{})}}));
 const db=createClient(api.href,process.env.ANON_KEY,opts);
 ok(await db.auth.signInWithPassword({email,password}));
 return {id:user.id,db,email,password};
}
const owner=await account("client"),other=await account("client"),contractor=await account("contractor");
const table="user_workspace_items";
const browser=await chromium.launch({executablePath:await packed.executablePath(),args:packed.args,headless:true});
try{
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR"});
 await page.goto(app.origin+"/prijava?role=client&next=%2Fprivatni-planer");
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(owner.email);
 await page.locator('input[type="password"]').fill(owner.password);
 await page.locator("form").filter({has:page.locator('input[type="password"]')}).getByRole("button",{name:"Prijavi se",exact:true}).click();
 const newItem=page.locator("summary").filter({hasText:"Dodaj stavku"});
 const title=page.getByLabel("Naslov",{exact:true});
 await expect(title).toBeHidden();
 await newItem.click();
 await title.fill("Synthetic first task",{timeout:20000});
 await newItem.click();
 await expect(title).toBeHidden();
 await newItem.click();
 await expect(title).toHaveValue("Synthetic first task");
 await page.getByLabel("Rok (neobavezno)",{exact:true}).fill("2027-01-21");
 await page.getByRole("button",{name:"Spremi stavku",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Synthetic first task"})).toBeVisible();
 const task=ok(await owner.db.from(table).select("*").single());
 assert.equal(task.due_at,"2027-01-21");
 assert.equal(task.user_id,owner.id);

 assert.deepEqual(ok(await other.db.from(table).select("id")),[]);
 assert.deepEqual(ok(await other.db.from(table).update({title:"Different user"}).eq("id",task.id).select("id")),[]);
 assert.deepEqual(ok(await other.db.from(table).delete().eq("id",task.id).select("id")),[]);
 assert.ok((await other.db.from(table).insert({user_id:owner.id,item_type:"note",title:"Forged owner"})).error);
 assert.ok((await contractor.db.from(table).insert({item_type:"task",title:"Contractor cannot create"})).error);
 assert.deepEqual(ok(await contractor.db.from(table).select("id")),[]);
 assert.ok((await createClient(api.href,process.env.ANON_KEY,opts).from(table).select("id")).error);

 let taskRow=page.getByRole("listitem").filter({hasText:"Synthetic first task"});
 await taskRow.getByRole("button",{name:"Uredi",exact:true}).click();
 await title.fill("Synthetic edited task");
 await page.getByRole("button",{name:"Spremi promjene",exact:true}).click();
 taskRow=page.getByRole("listitem").filter({hasText:"Synthetic edited task"});
 await expect(taskRow).toBeVisible();
 await taskRow.getByRole("button",{name:"Označi dovršeno",exact:true}).click();
 await expect(taskRow.getByRole("button",{name:"Ponovno otvori",exact:true})).toBeVisible();
 assert.equal(ok(await owner.db.from(table).select("is_done").eq("id",task.id).single()).is_done,true);
 await taskRow.getByRole("button",{name:"Ponovno otvori",exact:true}).click();
 await expect(taskRow.getByRole("button",{name:"Označi dovršeno",exact:true})).toBeVisible();

 await page.getByLabel("Vrsta",{exact:true}).selectOption("note");
 await expect(page.getByLabel("Rok (neobavezno)",{exact:true})).toHaveCount(0);
 await title.fill("Synthetic private note");
 await page.getByLabel("Detalji (neobavezno)",{exact:true}).fill("Disposable text only");
 await page.getByRole("button",{name:"Spremi stavku",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Synthetic private note"})).toBeVisible();
 await page.reload();
 await expect(page.getByRole("heading",{name:"Synthetic edited task"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Synthetic private note"})).toBeVisible();
 await taskRow.getByRole("button",{name:"Obriši",exact:true}).click();
 await taskRow.getByRole("button",{name:"Potvrdi brisanje",exact:true}).click();
 await expect(taskRow).toHaveCount(0);
 assert.deepEqual(ok(await owner.db.from(table).select("title")),[{title:"Synthetic private note"}]);
 assert.deepEqual(ok(await other.db.from(table).select("id")),[]);
 async function seedDone(account,titles){
  const rows=ok(await account.db.from(table).insert(titles.map(title=>({item_type:"task",title,body:""}))).select("id"));
  ok(await account.db.from(table).update({is_done:true}).in("id",rows.map(row=>row.id)));
 }
 await seedDone(owner,Array.from({length:21},(_,i)=>"Synthetic done history "+i));
 await seedDone(other,["Other account completed task"]);
 ok(await owner.db.from(table).insert({item_type:"task",title:"Synthetic active task"}));
 await page.reload();
 const history=page.getByRole("button",{name:"Dovršeno",exact:true});
 await history.click();
 await expect(history).toHaveAttribute("aria-pressed","true");
 await expect(page.getByRole("listitem")).toHaveCount(20);
 assert.equal(new URL(page.url()).hash,"#dovrseno");
 for(const hidden of ["Synthetic private note","Synthetic active task","Other account completed task"])await expect(page.getByRole("heading",{name:hidden,exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"Sljedeća",exact:true}).click();
 await expect(page.getByRole("listitem")).toHaveCount(1);
 await expect(page.getByRole("heading",{name:"Moje stavke",exact:true})).toBeFocused();
 const older=await page.getByRole("listitem").getByRole("heading").textContent();
 assert.match(older,/^Synthetic done history /);
 await page.getByRole("button",{name:"Ponovno otvori",exact:true}).click();
 await expect(page.getByRole("listitem")).toHaveCount(20);
 await expect(page.getByRole("heading",{name:older,exact:true})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Sljedeća",exact:true})).toHaveCount(0);
 await expect(page.getByRole("heading",{name:"Moje stavke",exact:true})).toBeFocused();
 await page.reload();
 await expect(history).toHaveAttribute("aria-pressed","true");
 await expect(page.getByRole("listitem")).toHaveCount(20);
 await page.getByRole("button",{name:"Sve stavke",exact:true}).click();
 await expect(page.getByRole("heading",{name:older,exact:true})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Synthetic active task",exact:true})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Synthetic private note",exact:true})).toBeVisible();
 // Use a clean guest session and real disposable Auth + planner storage, with only the source catalog mocked.
 const transferPage=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium",locale:"hr-HR"});
 await transferPage.context().route("**/*",route=>{
  const url=new URL(route.request().url());
  if(url.origin===api.origin&&url.pathname==="/rest/v1/price_benchmarks")return route.fulfill({json:[{
   id:"fixture-planner-tile",category:"Keramika",item_name:"Postavljanje podnih pločica",unit:"m²",region:"Osijek",
   price_min_eur:1234,price_max_eur:2345,scope:"Test",includes:[],excludes:[],source_name:"Fixture",
   source_url:"https://fixture.invalid/catalog",source_type:"public_price_list",observed_on:"2026-01-01",
   valid_until:null,confidence:"limited",sample_count:1,price_is_floor:false
  }]});
  return [app.origin,api.origin].includes(url.origin)?route.continue():route.abort();
 });
 await transferPage.goto(app.origin+"/kalkulator");
 await transferPage.getByLabel("Grad / područje").selectOption("Osijek");
 await transferPage.getByLabel("Količina (m²)").fill("4,5");
 await transferPage.getByRole("button",{name:/Dodaj u procjenu/}).click();
 await transferPage.getByRole("button",{name:"Prenesi u privatni planer",exact:true}).click();
 await transferPage.waitForURL(u=>u.pathname==="/prijava"&&u.searchParams.get("next")==="/privatni-planer?iz=kalkulator");
 assert.ok(!transferPage.url().includes("4,5")&&!transferPage.url().includes("Osijek"));
 await transferPage.getByRole("button",{name:"Prijava",exact:true}).click();
 await transferPage.locator('input[type="email"]').fill(owner.email);
 await transferPage.locator('input[type="password"]').fill(owner.password);
 await transferPage.locator("form").filter({has:transferPage.locator('input[type="password"]')}).getByRole("button",{name:"Prijavi se",exact:true}).click();
 const target=transferPage.getByLabel("Naslov",{exact:true});
 const prepare=transferPage.getByRole("button",{name:"Pripremi privatnu bilješku",exact:true});
 await expect(prepare).toBeEnabled({timeout:20000});
 await expect(target).toBeHidden();
 await transferPage.locator("summary").filter({hasText:"Dodaj stavku"}).click();
 await expect(target).toHaveValue("");
 const noteId="Popis radova iz kalkulatora";
 assert.deepEqual(ok(await owner.db.from(table).select("id").eq("title",noteId)),[]);
 await target.fill("Nespremljeni unos");
 await expect(prepare).toBeDisabled();
 await expect(target).toHaveValue("Nespremljeni unos");
 await target.fill("");
 await transferPage.locator("summary").filter({hasText:"Dodaj stavku"}).click();
 await expect(target).toBeHidden();
 await prepare.click();
 await expect(target).toBeFocused();
 await expect(target).toHaveValue(noteId);
 await expect(transferPage.getByLabel("Vrsta",{exact:true})).toHaveValue("note");
 const details=transferPage.getByLabel("Detalji (neobavezno)",{exact:true});
 await expect(details).toHaveValue(/Postavljanje podnih pločica · 4,5 m²/);
 assert.ok(!(await details.inputValue()).match(/1234|2345|fixture\.invalid/));
 assert.deepEqual(ok(await owner.db.from(table).select("id").eq("title",noteId)),[]);
 await transferPage.getByRole("button",{name:"Spremi stavku",exact:true}).click();
 await expect(transferPage.getByRole("heading",{name:noteId,exact:true})).toBeVisible();
 const transferred=ok(await owner.db.from(table).select("id,user_id,item_type,body").eq("title",noteId).single());
 assert.equal(transferred.user_id,owner.id);
 assert.equal(transferred.item_type,"note");
 assert.match(transferred.body,/4,5 m²/);
 assert.deepEqual(ok(await other.db.from(table).select("id").eq("id",transferred.id)),[]);
 await transferPage.reload();
 await expect(prepare).toHaveCount(0);
 await expect(transferPage.getByRole("heading",{name:noteId,exact:true})).toBeVisible();
 console.log("PASS: calculator guest → real login → editable private note; existing draft preserved, no auto-save or cost transfer; item visible only to owner.");
 console.log("PASS: owner-only completed history paging, deep link, reopening and retained notes; real mobile owner create/edit/complete/reopen/delete and persistent note; cross-client RLS and forged ownership denied, contractor/anonymous blocked.");
}finally{await browser.close();}
