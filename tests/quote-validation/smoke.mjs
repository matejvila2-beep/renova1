import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect,devices} from "@playwright/test";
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
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium"});
 let submissions=0;
 await page.route(url=>url.origin===api.origin&&url.pathname.endsWith("/rpc/submit_contractor_quote"),route=>{submissions++;return route.abort();});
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
 // Seed one saved proposal in the disposable database; the validation flow above never submits.
 const quote=ok(await ops.from("quotes").insert({project_id:project.id,contractor_id:contractor.user.id,total_eur:38.75,description:"Probni rok izvođenja: pet dana."}).select("id").single());
 ok(await ops.from("quote_line_items").insert({quote_id:quote.id,name:"Keramičarski radovi",category:"radovi",quantity:2.5,unit:"m²",unit_price_eur:15.5,vat_rate_percent:25,price_includes_vat:true,line_total_eur:38.75}));
 async function downloadPdf(view){
  const button=view.getByRole("button",{name:"Preuzmi PDF ponude",exact:true});
  await expect(button).toBeVisible({timeout:15000});
  const [file]=await Promise.all([view.waitForEvent("download"),button.click()]);
  assert.equal(file.suggestedFilename(),"RENOVA-ponuda-"+quote.id.slice(0,12)+".pdf");
  assert.equal((await readFile(await file.path())).subarray(0,5).toString(),"%PDF-");
 }
 await page.reload();
 await downloadPdf(page);
 const owner=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium"});
 await owner.goto(app.origin+"/prijava?mode=login&next="+encodeURIComponent(target));
 await owner.getByLabel("E-mail",{exact:true}).fill(client.email);
 await owner.getByLabel("Lozinka",{exact:true}).fill(client.password);
 await owner.getByRole("button",{name:"Prijavi se",exact:true}).click();
 await owner.waitForURL(app.origin+target);
 await downloadPdf(owner);
 const unrelated=await account("client");
 assert.deepEqual(ok(await unrelated.db.from("quotes").select("id").eq("id",quote.id)),[]);
 console.log("PASS: mobile validation submits nothing; both participants download an actual saved PDF; unrelated client cannot read the quote.");
}finally{await browser.close();}
