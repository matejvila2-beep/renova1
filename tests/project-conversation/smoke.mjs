import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect} from "@playwright/test";

const api=new URL(process.env.API_URL);
const app=new URL(process.env.APP_URL);
for(const url of [api,app])assert.ok(url.protocol==="http:"&&url.hostname==="127.0.0.1","Disposable loopback only");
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
 return ok(await owner.db.from("projects").insert({client_id:owner.id,title,property_type:"Kupaonica",city:"Osijek",area_m2:7,budget_eur:1200,description:"Synthetic test",status}).select("id").single(),title).id;
}

const browser=await chromium.launch();
const mail=new URL(process.env.MAILPIT_URL||"http://127.0.0.1:54324");
assert.equal(mail.protocol,"http:");
assert.equal(mail.hostname,"127.0.0.1");
async function registerClient(){
 const email="pilot-"+randomUUID()+"@renova.invalid", password=randomUUID();
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 try {
  await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  const page=await context.newPage();
  await page.goto(app.origin+"/prijava?next=%2Fkalkulator");
  await page.getByLabel("Ime i prezime",{exact:true}).fill("Synthetic Pilot Client");
  await page.getByLabel("E-mail",{exact:true}).fill(email);
  await page.getByLabel("Lozinka",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Izradi račun",exact:true}).click();
  await expect(page.getByText(/^Ako je potrebna potvrda/)).toBeVisible({timeout:15000});
  const db=createClient(api.href,process.env.ANON_KEY,{auth});
  const before=await db.auth.signInWithPassword({email,password});
  assert.equal(before.error?.code,"email_not_confirmed","Password login must wait for email confirmation");
  let message=null;
  await expect.poll(async()=>{
   try {
    const reply=await fetch(new URL("/api/v1/messages",mail));
    if(!reply.ok)return false;
    const {messages=[]}=await reply.json();
    message=messages.find(item=>item.To?.some(to=>to.Address?.toLowerCase()===email));
    return !!message;
   } catch {return false;}
  },{timeout:20000,message:"Synthetic confirmation arrived in the local test inbox"}).toBe(true);
  const htmlReply=await fetch(new URL("/view/"+encodeURIComponent(message.ID)+".html",mail));
  assert.ok(htmlReply.ok,"Open exact synthetic email");
  const html=await htmlReply.text();
  assert.match(html,/Potvrdi e-mail adresu/,"Croatian confirmation template");
  const urls=[...html.matchAll(/href=["']([^"']+)["']/gi)].map(match=>new URL(match[1].replace(/&amp;/g,"&"),mail));
  const link=urls.find(url=>url.origin===api.origin&&url.pathname.endsWith("/auth/v1/verify"));
  assert.ok(link,"Use only the expected local confirmation link");
  const callbackRedirect=page.waitForResponse(response=>
   new URL(response.url()).origin===app.origin&&new URL(response.url()).pathname==="/auth/callback"&&response.status()===307);
  await page.goto(link.href);
  await page.waitForURL(url=>url.origin===app.origin&&url.pathname==="/kalkulator"&&url.searchParams.get("potvrda")==="uspjeh",{timeout:15000});
  await expect(page.getByRole("heading",{name:/Kalkulator cijene i trajanja radova/})).toBeVisible();
  const callbackHeaders=await (await callbackRedirect).headersArray();
  const location=callbackHeaders.find(h=>h.name.toLowerCase()==="location")?.value;
  assert.equal(location,"/kalkulator?potvrda=uspjeh","Confirmation stays on the exact browser origin");
  const callbackCookies=callbackHeaders;
  const hasSessionCookie=callbackCookies.some(h=>h.name.toLowerCase()==="set-cookie"&&/^sb-.+-auth-token(?:\.\d+)?=[^;]/.test(h.value));
  assert.ok(hasSessionCookie,"Callback redirect must issue a session cookie (values never logged)");
  await page.getByRole("link",{name:"Moje renovacije",exact:true}).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("navigation",{name:"Brzi alati za renovaciju"})).toBeVisible({timeout:15000});
  const {user}=ok(await db.auth.signInWithPassword({email,password}),"Confirmed account signs in");
  console.log("PASS mobile: new client registers, Croatian confirmation arrives, signup is blocked until verified, confirmation opens calculator and signed-in dashboard.");
  return {id:user.id,email,password,db};
 } finally {await context.close();}
}
let owner;
try {owner=await registerClient();}catch(e){await browser.close();throw e;}

const contractor=await account("MessageContractor","contractor");
const otherClient=await account("OtherClient","client");
const otherContractor=await account("OtherContractor","contractor");
const mismatchedClient=await account("MismatchedMember","client");
const comparisonContractor=await account("ComparisonContractor","contractor");
const id=await project(owner,"Synthetic kitchen chat","open");
const quote=ok(await contractor.db.rpc("submit_contractor_quote",{p_project_id:id,p_total_eur:125,p_description:"Synthetic",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]}),"Synthetic quote");
const endpoint="/projekt/"+id+"#razgovor";
async function session(actor){
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const page=await context.newPage();
 page.on("response",response=>{const url=new URL(response.url());if(url.origin===api.origin&&url.pathname.startsWith("/rest/v1/")&&response.status()>=400)console.log("Local PostgREST",url.pathname,response.status());});
 if(actor){
  await page.goto(app.origin+"/prijava?mode=login&next=%2Fdashboard");
  await page.getByLabel("E-mail",{exact:true}).fill(actor.email);
  await page.getByLabel("Lozinka",{exact:true}).fill(actor.password);
  await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
  await page.waitForURL("**/dashboard");
 }
 return page;
}
const shortcut=page=>page.getByRole("link",{name:/Otvori razgovor/});
const conversation=page=>page.getByRole("region",{name:"Razgovor"});
async function send(page,text){
 const chat=conversation(page);
 await chat.getByLabel("Poruka",{exact:true}).fill(text);
 await chat.getByRole("button",{name:"Pošalji poruku",exact:true}).click();
 await expect(chat.getByText(text,{exact:true})).toBeVisible({timeout:15000});
}
try{
 const guest=await session(null);
 await guest.goto(app.origin+endpoint);
 await guest.waitForURL("**/prijava?**");
 await expect(conversation(guest)).toHaveCount(0);
 const outside=await session(otherContractor);
 await outside.goto(app.origin+endpoint);
 await expect(conversation(outside)).toBeVisible({timeout:15000});
 await expect(shortcut(outside)).toHaveCount(0);
 await expect(conversation(outside).getByLabel("Poruka",{exact:true})).toHaveCount(0);
 ok(await owner.db.from("quotes").update({status:"accepted"}).eq("id",quote).select("id").single(),"Accept synthetic quote");
 const client=await session(owner);
 const quickTools=client.getByRole("navigation",{name:"Brzi alati za renovaciju"});
 await expect(quickTools.getByRole("link",{name:"Kalkulator",exact:true})).toHaveAttribute("href","/kalkulator");
 await expect(quickTools.getByRole("link",{name:"Privatni planer",exact:true})).toHaveAttribute("href","/privatni-planer");
 await client.getByRole("heading",{name:"Synthetic kitchen chat"}).locator("../..").getByRole("link",{name:"Otvori →",exact:true}).click();
 await shortcut(client).click();
 await expect(client).toHaveURL(/#razgovor$/);
 const updates=client.locator("summary").filter({hasText:"Novosti i fotografije"});
 await expect(client.getByRole("button",{name:"Objavi ažuriranje"})).toBeHidden();
 await updates.focus();
 await client.keyboard.press("Enter");
 await expect(client.getByRole("button",{name:"Objavi ažuriranje"})).toBeVisible();
 await updates.click();
 await expect(client.getByRole("button",{name:"Objavi ažuriranje"})).toBeHidden();
 await expect(client.getByRole("region",{name:"Trošak i vrijeme za ovaj projekt"})).toBeVisible();
 await send(client,"Možemo li početi u ponedjeljak?");
 const worker=await session(contractor);
 await expect(worker.getByRole("navigation",{name:"Brzi alati za renovaciju"})).toHaveCount(0);
 await shortcut(worker).click();
 await expect(worker).toHaveURL(/#razgovor$/);
 await expect(conversation(worker)).toBeInViewport();
 await expect(worker.getByRole("region",{name:"Trošak i vrijeme za ovaj projekt"})).toHaveCount(0);
 await expect(conversation(worker).getByText("Možemo li početi u ponedjeljak?",{exact:true})).toBeVisible();
 await send(worker,"Može, odgovara mi ponedjeljak.");
 await client.goto(app.origin+"/dashboard");
 await shortcut(client).click();
 await expect(conversation(client).getByText("Može, odgovara mi ponedjeljak.",{exact:true})).toBeVisible();
 const now=Date.now();
 ok(await contractor.db.from("project_messages").insert([
  {project_id:id,sender_id:contractor.id,body:"Synthetic follow-up about keys",created_at:new Date(now+1000).toISOString()},
  {project_id:id,sender_id:contractor.id,body:"Synthetic follow-up about access",created_at:new Date(now+2000).toISOString()},
 ]),"Seed additional messages for the dashboard overflow");
 await client.goto(app.origin+"/dashboard");
 const olderMessages=client.locator("summary").filter({hasText:"Starije poruke"});
 await expect(client.getByText("Synthetic follow-up about access",{exact:true})).toBeVisible();
 await expect(client.getByText("Može, odgovara mi ponedjeljak.",{exact:true})).toBeHidden();
 await olderMessages.click();
 await expect(client.getByText("Može, odgovara mi ponedjeljak.",{exact:true})).toBeVisible();
 await olderMessages.click();
 await expect(client.getByText("Može, odgovara mi ponedjeljak.",{exact:true})).toBeHidden();
 for(const actor of [otherClient,otherContractor]){
  const page=await session(actor);
  await page.goto(app.origin+endpoint);
  await expect(page.getByRole("heading",{name:"Projekt nije dostupan"})).toBeVisible({timeout:15000});
  assert.deepEqual(ok(await actor.db.from("project_messages").select("id").eq("project_id",id),"Outside account observes no rows"),[]);
  assert.ok((await actor.db.from("project_messages").insert({project_id:id,sender_id:actor.id,body:"Synthetic blocked"})).error);
 }
 // A seeded role mismatch is not authorized by chat, even if other project rules show the project.
 ok(await ops.from("project_members").insert({project_id:id,user_id:mismatchedClient.id,member_role:"contractor"}),"Seed synthetic mismatched project role");
 const mismatchedPage=await session(mismatchedClient);
 await mismatchedPage.goto(app.origin+endpoint);
 await expect(conversation(mismatchedPage)).toBeVisible({timeout:15000});
 await expect(shortcut(mismatchedPage)).toHaveCount(0);
 await expect(conversation(mismatchedPage).getByLabel("Poruka",{exact:true})).toHaveCount(0);
 await expect(conversation(mismatchedPage).getByText("Možemo li početi u ponedjeljak?",{exact:true})).toHaveCount(0);
 assert.deepEqual(ok(await mismatchedClient.db.from("project_messages").select("id").eq("project_id",id),"Mismatched role sees no chat rows"),[]);
 assert.ok((await mismatchedClient.db.from("project_messages").insert({project_id:id,sender_id:mismatchedClient.id,body:"Synthetic blocked"})).error);
 console.log("PASS private chat: a synthetic member with a mismatched account role cannot read or send messages or see the composer.");
 const anon=createClient(api.href,process.env.ANON_KEY,{auth});
 const anonymousRead=await anon.from("project_messages").select("id").eq("project_id",id);
 assert.ok(anonymousRead.error||anonymousRead.data.length===0);
 assert.ok((await anon.from("project_messages").insert({project_id:id,sender_id:owner.id,body:"Synthetic blocked"})).error);
 // The launch path uses two real sessions against the disposable stack, without stubbing writes.
 const pilotTitle="Synthetic Osijek launch inquiry";
 await client.goto(app.origin+"/novi-projekt?pilot=osijek-kupaonica&room=Kupaonica&start=flex&area=5%2C5");
 await client.getByLabel("Naziv projekta",{exact:true}).fill(pilotTitle,{timeout:15000});
 await expect(client.getByLabel("Površina m²",{exact:true})).toHaveValue("5.5");
 await client.getByRole("checkbox",{name:/^MessageContractor/}).check();
 await client.getByRole("checkbox",{name:/^ComparisonContractor/}).check();
 await client.getByRole("button",{name:"Pošalji upit i objavi projekt",exact:true}).click();
 await client.waitForURL(/\/projekt\/[a-f0-9-]+(?:\?.*)?$/,{timeout:20000});
 const pilotPath=new URL(client.url()).pathname,pilotId=pilotPath.split("/").pop();
 await expect(client.getByRole("heading",{name:pilotTitle,exact:true})).toBeVisible();
 assert.notEqual(pilotId,id);
 const notices=ok(await contractor.db.from("notifications").select("id,href").eq("project_id",pilotId).eq("notification_type","new_project_inquiry"),"Directed inquiry notice");
 assert.equal(notices.length,1);
 assert.equal(notices[0].href,pilotPath);
 assert.deepEqual(ok(await otherContractor.db.from("notifications").select("id").eq("project_id",pilotId),"No unrelated notification"),[]);
 await worker.goto(app.origin+"/dashboard");
 const noticeCard=worker.locator(".item").filter({hasText:"Novi upit za ponudu"}).filter({hasText:pilotTitle});
 await expect(noticeCard).toBeVisible({timeout:15000});
 const respond=noticeCard.getByRole("link",{name:"Javi dostupnost →",exact:true});
 const composeQuote=noticeCard.getByRole("link",{name:"Sastavi ponudu →",exact:true});
 await expect(composeQuote).toHaveAttribute("href",pilotPath+"#sastavi-ponudu");
 await respond.click();
 await expect(worker).toHaveURL(app.origin+pilotPath+"#razgovor");
 const projectMessage=worker.getByLabel("Poruka",{exact:true});
 await projectMessage.fill("Radna bilješka koja se ne smije prebrisati.");
 const noAvailability=worker.getByRole("button",{name:"Ne mogu preuzeti posao",exact:true});
 await expect(noAvailability).toBeDisabled();
 await projectMessage.fill("");
 await noAvailability.click();
 await expect(projectMessage).toHaveValue("Hvala na upitu! Trenutačno ne mogu preuzeti ovaj posao.");
 assert.deepEqual(ok(await owner.db.from("project_messages").select("id").eq("project_id",pilotId),"Draft was not sent"),[]);
 await worker.goto(app.origin+"/dashboard");
 await composeQuote.click();
 await expect(worker).toHaveURL(app.origin+pilotPath+"#sastavi-ponudu");
 await expect(worker.getByRole("heading",{name:"Sastavi ponudu"})).toBeInViewport({timeout:15000});
 const lineName="Sintetičko postavljanje pločica";
 await worker.getByLabel("Naziv rada / materijala",{exact:true}).fill(lineName);
 await worker.getByLabel("Količina",{exact:true}).fill("5,5");
 await worker.getByLabel("Jedinica",{exact:true}).fill("m²");
 await worker.getByLabel("Cijena po jedinici (€)",{exact:true}).fill("20");
 await worker.getByLabel("Stopa PDV-a",{exact:true}).selectOption("25");
 // Set the intended net-price mode explicitly instead of depending on the gross-price default.
 await worker.getByRole("checkbox",{name:"Cijena uključuje PDV",exact:true}).uncheck();
 const submitQuote=worker.getByRole("button",{name:/^Pošalji ponudu klijentu/});
 await expect(submitQuote).toBeEnabled();
 await submitQuote.click();
 await expect(worker.getByRole("heading",{name:"Moja ponuda za ovaj projekt"})).toBeVisible({timeout:15000});
 const clientNotice=ok(await owner.db.from("notifications").select("id,href").eq("project_id",pilotId).eq("notification_type","new_quote"),"Client's quote notification");
 assert.equal(clientNotice.length,1);
 assert.ok(clientNotice[0].href.startsWith(pilotPath));
 // Same-document hash navigation would leave the original empty quote list mounted.
 await client.goto(app.origin+"/dashboard");
 const received=client.locator(".item").filter({hasText:"Stigla je nova ponuda"}).filter({hasText:pilotTitle});
 await expect(received).toBeVisible({timeout:15000});
 await received.getByRole("link",{name:"Otvori →",exact:true}).click();
 await expect(client).toHaveURL(new RegExp(pilotPath+"(?:#.*)?$"));
 const quoteList=client.locator("#ponude");
 await expect(quoteList.getByRole("heading",{name:"Usporedba ponuda",exact:true})).toBeVisible({timeout:15000});
 await expect(quoteList.getByText("MessageContractor",{exact:true}).first()).toBeVisible();
 await expect(quoteList.getByText(/137,50|137,5/).first()).toBeVisible();
 await expect(quoteList.getByText(new RegExp("^"+lineName))).toBeVisible();
 const sent=ok(await owner.db.from("quotes").select("total_eur,status").eq("project_id",pilotId).single(),"Owner reads submitted quote");
 assert.equal(Number(sent.total_eur),137.5);
 assert.equal(sent.status,"sent");
 await expect(quoteList.getByText("Usporedi što je uključeno, ne samo cijenu",{exact:true})).toHaveCount(0);
 ok(await comparisonContractor.db.rpc("submit_contractor_quote",{
  p_project_id:pilotId,p_total_eur:162.5,p_description:"Odvoz otpada uključen. Rok: osam radnih dana.",
  p_items:[
   {name:lineName,category:"radovi",quantity:5.5,unit:"m²",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:137.5},
   {name:"Odvoz otpada",category:"prijevoz",quantity:1,unit:"kom",unit_price_eur:25,vat_rate_percent:25,price_includes_vat:true,line_total_eur:25},
  ],
 }),"Second invited contractor submits comparable quote");
 await client.reload();
 await expect(quoteList.getByText("Usporedi što je uključeno, ne samo cijenu",{exact:true})).toBeVisible();
 await expect(quoteList.getByRole("heading",{name:"25,00 €",exact:true})).toBeVisible();
 const cheaper=quoteList.locator(".item").filter({has:client.getByRole("heading",{name:"MessageContractor",exact:true})});
 const fuller=quoteList.locator(".item").filter({has:client.getByRole("heading",{name:"ComparisonContractor",exact:true})});
 await expect(cheaper.getByText("Najniži iznos",{exact:true})).toBeVisible();
 await expect(cheaper.getByText(/^Odvoz otpada/)).toHaveCount(0);
 await expect(fuller.getByText(/^Odvoz otpada ·/)).toBeVisible();
 await expect(fuller.getByText("Najniži iznos",{exact:true})).toHaveCount(0);
 assert.deepEqual(ok(await otherClient.db.from("quotes").select("id").eq("project_id",pilotId),"Unrelated client cannot read the quote"),[]);
 const winner=ok(await owner.db.from("quotes").select("id").eq("project_id",pilotId).eq("contractor_id",contractor.id).single(),"Fetch selected test quote");
 await cheaper.getByRole("button",{name:"Prihvati",exact:true}).click();
 await expect(client.getByText("Ponuda je prihvaćena.",{exact:true})).toBeVisible();
 const decided=ok(await owner.db.from("quotes").select("status").eq("id",winner.id).single(),"Accepted quote persisted");
 assert.equal(decided.status,"accepted");
 assert.equal(ok(await contractor.db.from("notifications").select("id").eq("project_id",pilotId).eq("notification_type","quote_accepted"),"One acceptance notification").length,1);
 await client.goto(app.origin+pilotPath+"#razgovor");
 await send(client,"Potvrđujem dogovor za ovu probnu kupaonicu.");
 // Worker is still on this project; activating the same-page shortcut must fetch current rows.
 await worker.getByRole("navigation",{name:"Brzi pristup razgovoru"}).getByRole("link",{name:/Otvori razgovor/}).click();
 await expect(worker).toHaveURL(app.origin+pilotPath+"#razgovor");
 const workerChat=conversation(worker);
 await expect(workerChat.getByText("Potvrđujem dogovor za ovu probnu kupaonicu.",{exact:true})).toBeVisible({timeout:15000});
 const draftReply=workerChat.getByLabel("Poruka",{exact:true});
 await draftReply.fill("Ovo je još nacrt.");
 await workerChat.getByRole("button",{name:"Osvježi razgovor",exact:true}).click();
 await expect(workerChat.getByText("Razgovor je osvježen.",{exact:true})).toBeVisible();
 await expect(draftReply).toHaveValue("Ovo je još nacrt.");
 await send(worker,"Hvala, zaprimio sam potvrdu.");
 const secondDecision=await owner.db.from("quotes").update({status:"accepted"}).eq("id",winner.id).eq("status","sent").select("id");
 assert.equal(ok(secondDecision,"Finished decision cannot apply twice").length,0);
 assert.equal(ok(await contractor.db.from("notifications").select("id").eq("project_id",pilotId).eq("notification_type","quote_accepted"),"Still one acceptance notification").length,1);
 console.log("PASS mobile: client accepted the quote from the same pilot, contractor notified once, both parties exchanged messages.");

 console.log("PASS real mobile: direct Osijek inquiry, assigned contractor notification, itemized quote with VAT, two-offer scope comparison, unrelated account isolated.");
 console.log("PASS real browser: dashboard deep links, client and accepted contractor send/read, no access for unrelated accounts or guest");
}finally{await browser.close();}
