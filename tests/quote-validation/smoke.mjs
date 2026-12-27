import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {createClient} from "@supabase/supabase-js";
import {chromium,webkit,expect,devices} from "@playwright/test";
import bundledChromium from "@sparticuz/chromium";

const app=new URL(process.env.APP_URL), api=new URL(process.env.API_URL);
for(const url of [app,api])assert.ok(url.hostname==="127.0.0.1"&&url.protocol==="http:");
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,opts);
function ok(result){assert.ok(!result.error,JSON.stringify(result.error));return result.data;}
async function account(role){
 const name="Synthetic "+role,email=randomUUID()+"@renova.invalid",password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:name,...(role==="contractor"?{company_name:name,services:["Keramika"],service_areas:["Osijek"]}:{})}}));
 const db=createClient(api.href,process.env.ANON_KEY,opts);
 ok(await db.auth.signInWithPassword({email,password}));
 return {user,db,email,password};
}
const client=await account("client");
const contractor=await account("contractor");
const project=ok(await client.db.from("projects").insert({client_id:client.user.id,title:"Synthetic bathroom",property_type:"Kupaonica",city:"Osijek",area_m2:7,status:"open"}).select("id").single());
const browser=await chromium.launch({executablePath:await bundledChromium.executablePath(),args:bundledChromium.args,headless:true});
try{
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium",acceptDownloads:true});
 let submissions=0;
 const isSubmission=url=>url.origin===api.origin&&url.pathname.endsWith("/rpc/submit_contractor_quote");
 await page.route(isSubmission,route=>{submissions++;return route.abort();});
 const target="/projekt/"+project.id;
 await page.goto(app.origin+"/prijava?role=contractor&next="+encodeURIComponent(target));
 await page.getByRole("button",{name:"Prijava",exact:true}).click();
 await page.locator('input[type="email"]').fill(contractor.email);
 await page.locator('input[type="password"]').fill(contractor.password);
 await page.locator("form").filter({has:page.locator('input[type="password"]')}).getByRole("button",{name:"Prijavi se",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Sastavi ponudu"})).toBeVisible({timeout:20000});
 const name=page.getByLabel("Naziv rada / materijala"),quantity=page.getByLabel("Količina",{exact:true}),price=page.getByLabel("Cijena po jedinici (€)");
 const submit=page.getByRole("button",{name:/^Pošalji ponudu klijentu/});
 const correction=page.getByRole("link",{name:"Provjeri stavku 1",exact:true});
 const hint=page.locator("#quote-submit-hint");
 await name.fill("Keramičarski radovi");
 await quantity.fill("0");
 await price.fill("10");
 await expect(submit).toBeDisabled();
 await expect(hint).toContainText("Unesi količinu između");
 await correction.click();
 await expect(quantity).toBeFocused();
 await quantity.fill("2");
 await price.fill("-1");
 await expect(submit).toBeDisabled();
 await expect(hint).toContainText("Unesi cijenu po jedinici");
 await correction.click();
 await expect(price).toBeFocused();
 await price.fill("1,999");
 await expect(hint).toContainText("najviše dvije decimale");
 await quantity.fill("2,50");
 await price.fill("15,50");
 await expect(quantity).toHaveValue("2,50");
 await expect(price).toHaveValue("15,50");
 await expect(submit).toBeEnabled();
 await expect(correction).toHaveCount(0);
 await expect(page.getByText(/38,75/).first()).toBeVisible();
 assert.equal(submissions,0,"validation smoke must not submit a quote");
 await page.unroute(isSubmission);
 if(process.env.RENOVA_VERIFY_QUOTE_LIMIT==="1"){
  assert.match(contractor.user.id,/^[a-f0-9-]{36}$/i);
  const sql=(input)=>execFileSync("docker",["exec","-i","supabase_db_renova-quote-validation","psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{input,encoding:"utf8"});
  sql("select renova_private.enable_quote_quota(); insert into renova_private.quote_monthly_usage(contractor_id,month_start,used) values ('"+contractor.user.id+"', date_trunc('month', now() at time zone 'Europe/Zagreb')::date, 3);");
  await submit.click();
  await expect(page.locator("#sastavi-ponudu").getByRole("alert")).toContainText("Ponuda nije poslana");
  await expect(name).toHaveValue("Keramičarski radovi");
  await expect(quantity).toHaveValue("2,50");
  await expect(price).toHaveValue("15,50");
  const [backup]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Preuzmi neposlani nacrt"}).click()]);
  assert.equal(backup.suggestedFilename(),"RENOVA-nacrt-ponude-NIJE-POSLANO.txt");
  const typed=await readFile(await backup.path(),"utf8");
  assert.match(typed,/NIJE POSLANO/);assert.match(typed,/Keramičarski radovi/);assert.match(typed,/2,50/);assert.match(typed,/15,50/);
  assert.deepEqual(ok(await client.db.from("quotes").select("id").eq("project_id",project.id)),[]);
  sql("update renova_private.quote_quota_config set enabled=false where singleton;");
 }
 // Save a real synthetic offer through the same form used by contractors.
 await quantity.fill("0,10");
 await price.fill("4,60");
 await page.getByLabel("Stopa PDV-a",{exact:true}).selectOption("25");
 await page.getByRole("checkbox",{name:"Cijena uključuje PDV",exact:true}).uncheck();
 await expect(submit).toBeEnabled();
 await submit.click();
 await expect(page.getByRole("heading",{name:"Moja ponuda za ovaj projekt"})).toBeVisible({timeout:15000});
 const quote=ok(await client.db.from("quotes").select("id,total_eur").eq("project_id",project.id).single());
 assert.equal(Number(quote.total_eur),0.58);
 async function downloadPdf(view){
  const button=view.getByRole("button",{name:"Preuzmi PDF ponude",exact:true});
  await expect(button).toBeVisible({timeout:15000});
  const [file]=await Promise.all([view.waitForEvent("download"),button.click()]);
  assert.equal(file.suggestedFilename(),"RENOVA-ponuda-"+quote.id.slice(0,12)+".pdf");
  const filePath=await file.path();
  assert.equal((await readFile(filePath)).subarray(0,5).toString(),"%PDF-");
  const text=execFileSync("pdftotext",["-layout",filePath,"-"],{encoding:"utf8"});
  assert.match(text,/Neto iznos\s+0,46 €/);
  assert.match(text,/PDV ukupno\s+0,12 €/);
  assert.match(text,/UKUPNO S PDV-om\s+0,58 €/);
 }
 async function signIn(view,actor){
  await view.goto(app.origin+"/prijava?mode=login&next="+encodeURIComponent(target));
  await view.getByLabel("E-mail",{exact:true}).fill(actor.email);
  await view.getByLabel("Lozinka",{exact:true}).fill(actor.password);
  await view.getByRole("button",{name:"Prijavi se",exact:true}).click();
  await view.waitForURL(app.origin+target);
 }
 await downloadPdf(page);
 const owner=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium"});
 await signIn(owner,client);
 await downloadPdf(owner);
 const unrelated=await account("client");
 assert.deepEqual(ok(await unrelated.db.from("quotes").select("id").eq("id",quote.id)),[]);
 const safariEngine=await webkit.launch();
 try{
  for(const actor of [client,contractor]){
   const mobile=await safariEngine.newPage(devices["iPhone 13"]);
   try{await signIn(mobile,actor);await downloadPdf(mobile);}finally{await mobile.close();}
  }
 }finally{await safariEngine.close();}
 console.log("PASS: invalid mobile validation never submits; a real form submission rounds to €0.58; both participants download in Chromium and WebKit; unrelated client cannot read the quote.");
}finally{await browser.close();}
