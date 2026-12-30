import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect as baseExpect} from "@playwright/test";

const expect=baseExpect.configure({timeout:20000});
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
async function project(owner,title,status,city="Osijek"){
 return ok(await owner.db.from("projects").insert({client_id:owner.id,title,property_type:"Kupaonica",city,area_m2:7,budget_eur:1200,description:"Synthetic test",status}).select("id").single(),title).id;
}

const owner=await account("MessageOwner","client");
const contractor=await account("MessageContractor","contractor");
const otherClient=await account("OtherClient","client");
const otherContractor=await account("OtherContractor","contractor");
const comparisonContractor=await account("ComparisonContractor","contractor");
const id=await project(owner,"Synthetic kitchen chat","open");
const quote=ok(await contractor.db.rpc("submit_contractor_quote",{p_project_id:id,p_total_eur:125,p_description:"Synthetic",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]}),"Synthetic quote");
const endpoint="/projekt/"+id+"#razgovor";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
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
 await expect(chat.getByRole("article").getByText(text,{exact:true})).toBeVisible({timeout:15000});
}
try{
 const guidePage=await session(null);
 await guidePage.goto(app.origin+"/novi-projekt");
 const guide=guidePage.getByRole("region",{name:"Što je moj sljedeći korak?"});
 await expect(guide).toBeVisible();
 assert.ok(await guidePage.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),"Mobile guide must not overflow");
 await guide.getByRole("link",{name:/Izračunaj okvirni trošak/}).click();
 await expect(guidePage).toHaveURL(app.origin+"/kalkulator");
 await expect(guidePage.getByRole("heading",{name:/Kalkulator cijene i trajanja/})).toBeVisible();
 await guidePage.goto(app.origin+"/novi-projekt");
 await guidePage.getByLabel("U kojem je gradu projekt?").fill("djakovo");
 await guide.getByRole("link",{name:/Izračunaj okvirni trošak/}).click();
 await expect(guidePage.locator("#calc-region")).toHaveValue("Đakovo");
 await guidePage.getByRole("link",{name:"Novi projekt",exact:true}).click();
 await expect(guidePage.getByLabel("U kojem je gradu projekt?")).toHaveValue("Đakovo");
 console.log("PASS mobile roundtrip: known city stays selected between inquiry starter and calculator without login.");

 await guidePage.goto(app.origin+"/novi-projekt");
 await expect(guide.getByText(/Besplatan izmišljeni primjer/)).toBeVisible();
 await guide.getByRole("link",{name:/Vidi primjer usporedbe/}).click();
 await expect(guidePage).toHaveURL(app.origin+"/pretplata?audience=client#primjer-usporedbe");
 await expect(guidePage.locator("#primjer-usporedbe")).toBeVisible();
 await guidePage.goto(app.origin+"/novi-projekt");
 await guide.getByRole("link",{name:/Započni privatni projekt/}).click();
 await expect(guidePage).toHaveURL(/\/prijava\?.*moji-planovi/);
 await guidePage.goto(app.origin+"/novi-projekt");
 await guide.getByRole("link",{name:"Pripremi upit izvođačima"}).click();
 await expect(guidePage).toHaveURL(/#upit-izvodacima$/);
 console.log("PASS mobile guest guide: free calculator and sample reachable, existing private login and inquiry paths preserved, no horizontal overflow.");
 const guest=await session(null);
 await guest.goto(app.origin+endpoint);
 await guest.waitForURL("**/prijava?**");
 await expect(conversation(guest)).toHaveCount(0);
 const localTitle="Synthetic homeowner bathroom";
 await project(owner,localTitle,"open","Đakovo");
 const outside=await session(otherContractor);
 const contractorSearch=outside.getByLabel("Pretraži projekte",{exact:true});
 await contractorSearch.fill("dakov");
 await expect(outside.getByRole("heading",{name:localTitle,exact:true})).toBeVisible();
 await expect(outside.getByRole("heading",{name:"Synthetic kitchen chat",exact:true})).toHaveCount(0);
 console.log("PASS mobile contractor search: dakov matches Đakovo without broadening the visible results.");
 const cityFilter=outside.getByLabel("Grad",{exact:true});
 await cityFilter.selectOption("Đakovo");
 const clearFilters=outside.getByRole("button",{name:"Očisti filtre",exact:true});
 await expect(clearFilters).toBeVisible();
 await clearFilters.click();
 await expect(contractorSearch).toHaveValue("");
 await expect(cityFilter).toHaveValue("Sve");
 await expect(contractorSearch).toBeFocused();
 await expect(outside.getByRole("heading",{name:"Synthetic kitchen chat",exact:true})).toBeVisible();
 console.log("PASS mobile contractor search: clear resets both matching filters and returns focus to search.");
 await contractorSearch.fill("dakov");
 await cityFilter.selectOption("Đakovo");
 const projectCard=outside.getByRole("article").filter({has:outside.getByRole("heading",{name:localTitle,exact:true})});
 await projectCard.getByRole("link",{name:/Pogledaj projekt/}).click();
 await expect(outside.getByRole("heading",{level:1,name:localTitle,exact:true})).toBeVisible();
 await outside.getByRole("link",{name:"← Moje renovacije",exact:true}).click();
 await expect(contractorSearch).toHaveValue("dakov");
 await expect(cityFilter).toHaveValue("Đakovo");
 await expect(outside.getByRole("heading",{name:"Synthetic kitchen chat",exact:true})).toHaveCount(0);
 console.log("PASS mobile contractor listing: open project and return preserves entered text and selected city.");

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
 ok(await ops.from("project_messages").insert([
  {project_id:id,sender_id:contractor.id,recipient_id:owner.id,body:"Synthetic follow-up about keys",created_at:new Date(now+1000).toISOString()},
  {project_id:id,sender_id:contractor.id,recipient_id:owner.id,body:"Synthetic follow-up about access",created_at:new Date(now+2000).toISOString()},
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
  assert.ok((await actor.db.from("project_messages").insert({project_id:id,sender_id:actor.id,recipient_id:owner.id,body:"Synthetic blocked"})).error);
 }
 const anon=createClient(api.href,process.env.ANON_KEY,{auth});
 const anonymousRead=await anon.from("project_messages").select("id").eq("project_id",id);
 assert.ok(anonymousRead.error||anonymousRead.data.length===0);
 assert.ok((await anon.from("project_messages").insert({project_id:id,sender_id:owner.id,recipient_id:contractor.id,body:"Synthetic blocked"})).error);
 // The launch path uses two real sessions against the disposable stack, without stubbing writes.
 const pilotTitle="Synthetic Osijek launch inquiry";
 await client.goto(app.origin+"/novi-projekt?pilot=osijek-kupaonica&room=Kupaonica&start=flex&area=5%2C5");
 const directed=client.getByRole("region",{name:"Nastavi s pripremom upita"});
 await expect(directed).toBeVisible();
 await expect(client.getByRole("region",{name:"Što je moj sljedeći korak?"})).toHaveCount(0);
 await directed.getByRole("link",{name:"Pregledaj upit"}).click();
 await expect(client).toHaveURL(/#upit-izvodacima$/);
 console.log("PASS mobile: imported pilot opens the existing inquiry form rather than restarting the generic guide.");

 await client.getByLabel("Naziv projekta",{exact:true}).fill(pilotTitle,{timeout:15000});
 await expect(client.getByLabel("Površina m²",{exact:true})).toHaveValue("5.5");
 const directory=client.locator("details").filter({has:client.locator("summary").filter({hasText:"Dostupni izvođači za odabir"})});
 await expect(directory).toBeVisible();
 if(!await directory.evaluate(element=>element.open))await directory.locator("summary").click();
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
 // Direct invitation of two contractors is deliberately private per pair,
 // before either has submitted an accepted quote.
 const workerChat=conversation(worker);
 await projectMessage.fill("Private worker A availability");
 await send(worker,"Private worker A availability");
 const ownerChat=conversation(client);
 const picker=ownerChat.getByLabel("Razgovor s izvođačem");
 await expect(picker).toHaveValue("");
 await expect(ownerChat.getByLabel("Poruka",{exact:true})).toHaveCount(0);
 await picker.selectOption(contractor.id);
 await expect(ownerChat.getByText("Private worker A availability",{exact:true})).toBeVisible();
 await ownerChat.getByLabel("Poruka",{exact:true}).fill("Draft only for contractor A");
 await picker.selectOption(comparisonContractor.id);
 await expect(ownerChat.getByText("Private worker A availability",{exact:true})).toHaveCount(0);
 await expect(ownerChat.getByLabel("Poruka",{exact:true})).toHaveValue("");
 await send(client,"Private owner message to B");
 await picker.selectOption(contractor.id);
 await expect(ownerChat.getByLabel("Poruka",{exact:true})).toHaveValue("Draft only for contractor A");
 await expect(ownerChat.getByText("Private owner message to B",{exact:true})).toHaveCount(0);
 await send(client,"Private owner reply to A");
 const workerB=await session(comparisonContractor);
 await workerB.goto(app.origin+pilotPath+"#razgovor");
 const chatB=conversation(workerB);
 await expect(chatB.getByText("Private owner message to B",{exact:true})).toBeVisible();
 await expect(chatB.getByText("Private owner reply to A",{exact:true})).toHaveCount(0);
 await expect(chatB.getByText("Private worker A availability",{exact:true})).toHaveCount(0);
 await expect(chatB.getByLabel("Razgovor s izvođačem")).toHaveCount(0);
 await send(workerB,"Private worker B response");
 await worker.reload(); // Already on this hash; fetch the latest stored messages.
 await expect(workerChat.getByText("Private owner reply to A",{exact:true})).toBeVisible();
 await expect(workerChat.getByText("Private worker B response",{exact:true})).toHaveCount(0);
 await expect(workerChat.getByText("Private owner message to B",{exact:true})).toHaveCount(0);
 // A dashboard item opens the matching pair, not the first contractor.
 await client.goto(app.origin+"/dashboard");
 const activityB=client.locator(".item").filter({hasText:"Private worker B response"});
 await expect(activityB).toBeVisible();
 const privateLink=activityB.getByRole("link",{name:/Otvori razgovor/});
 await expect(privateLink).toHaveAttribute("href",pilotPath+"?razgovor="+comparisonContractor.id+"#razgovor");
 await privateLink.click();
 await expect(ownerChat.getByText("Private worker B response",{exact:true})).toBeVisible();
 await expect(ownerChat.getByText("Private worker A availability",{exact:true})).toHaveCount(0);
 // Privileged fixture may preserve an old audience-less row; neither current
 // participant nor dashboard can retrieve it through application credentials.
 ok(await ops.from("project_messages").insert({project_id:pilotId,sender_id:owner.id,body:"Legacy shared marker"}),"Seed synthetic legacy marker");
 for(const [actor,other] of [[owner,contractor],[contractor,owner],[comparisonContractor,owner]]){
  assert.ok((await actor.db.from("project_messages").insert({project_id:pilotId,sender_id:actor.id,body:"Missing recipient"})).error);
  assert.ok((await actor.db.from("project_messages").insert({project_id:pilotId,sender_id:actor.id,recipient_id:actor.id,body:"Self recipient"})).error);
  assert.ok((await actor.db.from("project_messages").insert({project_id:pilotId,sender_id:other.id,recipient_id:actor.id,body:"Forged sender"})).error);
  const rows=ok(await actor.db.from("project_messages").select("recipient_id,body").eq("project_id",pilotId),"Allowed private rows");
  assert.ok(rows.every(m=>m.recipient_id!==null&&!m.body.includes("Legacy shared marker")));
 }
 assert.deepEqual(ok(await otherContractor.db.from("project_messages").select("id").eq("project_id",pilotId),"Outside sees no direct messages"),[]);
 assert.ok((await contractor.db.from("project_messages").insert({project_id:pilotId,sender_id:contractor.id,recipient_id:comparisonContractor.id,body:"Worker-to-worker attack"})).error);
 assert.ok((await comparisonContractor.db.from("project_messages").insert({project_id:id,sender_id:comparisonContractor.id,recipient_id:owner.id,body:"Wrong project attack"})).error);
 assert.ok((await otherContractor.db.from("project_messages").insert({project_id:pilotId,sender_id:otherContractor.id,recipient_id:owner.id,body:"Not invited"})).error);
 assert.ok((await anon.from("project_messages").insert({project_id:pilotId,sender_id:owner.id,recipient_id:contractor.id,body:"Not signed in"})).error);
 console.log("PASS private invitation conversations before acceptance: exact pairs, draft isolation, dashboard deep links, legacy hidden, and forged writes denied.");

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
 await expect(quoteList.getByRole("heading",{name:"Primljene ponude",exact:true})).toBeVisible({timeout:15000});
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
 await expect(quoteList.getByRole("heading",{name:"Strukturirana usporedba dviju ponuda"})).toBeVisible();
 await expect(quoteList.getByRole("heading",{name:"25,00 €",exact:true})).toHaveCount(0);
 const cheaper=quoteList.locator(".item").filter({has:client.getByRole("heading",{name:"MessageContractor",exact:true})});
 const fuller=quoteList.locator(".item").filter({has:client.getByRole("heading",{name:"ComparisonContractor",exact:true})});
 for(const action of ["Prihvati","Odbij","Preuzmi PDF ponude"]){
  await expect(quoteList.getByRole("button",{name:new RegExp("^"+action+": MessageContractor, 137,50")})).toBeVisible();
  await expect(quoteList.getByRole("button",{name:new RegExp("^"+action+": ComparisonContractor, 162,50")})).toBeVisible();
 }
 await expect(cheaper.getByText("Najniži iznos",{exact:true})).toHaveCount(0);
 await expect(cheaper.getByText(/^Odvoz otpada/)).toHaveCount(0);
 await expect(fuller.getByText(/^Odvoz otpada ·/)).toBeVisible();
 await expect(fuller.getByText("Najniži iznos",{exact:true})).toHaveCount(0);
 assert.deepEqual(ok(await otherClient.db.from("quotes").select("id").eq("project_id",pilotId),"Unrelated client cannot read the quote"),[]);
 console.log("PASS real mobile: direct Osijek inquiry, assigned contractor notification, itemized quote with VAT, two-offer scope comparison, unrelated account isolated.");
 console.log("PASS real browser: dashboard deep links, client and accepted contractor send/read, no access for unrelated accounts or guest");
}finally{await browser.close();}
