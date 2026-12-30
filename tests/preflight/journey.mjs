import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect as baseExpect} from "@playwright/test";
const expect=baseExpect.configure({timeout:30000});

const api=new URL(process.env.API_URL);
const app=new URL(process.env.APP_URL);
for(const url of [api,app])assert.ok(url.protocol==="http:"&&url.hostname==="127.0.0.1","Disposable loopback only");
const auth={persistSession:false,autoRefreshToken:false};
const ops=createClient(api.href,process.env.SERVICE_ROLE_KEY,{auth});
function ok(r,label){assert.ok(!r.error,label+": "+(r.error?.message||""));return r.data;}
async function account(name,role){
 const email=name.toLowerCase().replaceAll(" ","")+randomUUID()+"@renova.invalid",password=randomUUID();
 const {user}=ok(await ops.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,city:"Osijek",full_name:name,...(role==="contractor"?{company_name:name,services:["Keramika"],service_areas:["Osijek"]}:{})}}),"Create "+name);
 const db=createClient(api.href,process.env.ANON_KEY,{auth});
 ok(await db.auth.signInWithPassword({email,password}),"API session "+name);
 return {id:user.id,email,password,db};
}
const width=Number(process.argv[2]);
assert.ok([320,390,1440].includes(width));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const contextOptions={viewport:{width,height:852},isMobile:width<600,hasTouch:width<600};
const mail=new URL(process.env.MAILPIT_URL||"http://127.0.0.1:54324");
assert.equal(mail.protocol,"http:");
assert.equal(mail.hostname,"127.0.0.1");
async function registerClient(){
 const email="pilot-"+randomUUID()+"@renova.invalid", password=randomUUID();
 const context=await browser.newContext(contextOptions);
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
async function session(actor){
 const context=await browser.newContext(contextOptions);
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

const conversation=page=>page.getByRole("region",{name:"Razgovor"});
async function send(page,text){
 const chat=conversation(page);
 await chat.getByLabel("Poruka",{exact:true}).fill(text);
 await chat.getByRole("button",{name:"Pošalji poruku",exact:true}).click();
 // A textarea can still contain the draft while the write is pending.
 await expect(chat.getByRole("article").getByText(text,{exact:true})).toBeVisible({timeout:30000});
}

async function checkWidth(page){
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Overflow at "+width+" on "+new URL(page.url()).pathname);
}
try {
 const owner=await registerClient();
 const suffix=randomUUID().slice(0,6);
 const first="Test A "+suffix,second="Test B "+suffix;
 const contractor=await account(first,"contractor"),other=await account(second,"contractor");
 const client=await session(owner);
 const pilotTitle="Test Osijek "+suffix;
 await client.goto(app.origin+"/novi-projekt?pilot=osijek-kupaonica&room=Kupaonica&start=flex&area=5%2C5");
 const directed=client.getByRole("region",{name:"Nastavi s pripremom upita"});
 await expect(directed).toBeVisible();
 await expect(client.getByRole("region",{name:"Što je moj sljedeći korak?"})).toHaveCount(0);
 await directed.getByRole("link",{name:"Pregledaj upit"}).click();
 await expect(client).toHaveURL(/#upit-izvodacima$/);
 console.log("PASS mobile: imported pilot opens the existing inquiry form rather than restarting the generic guide.");

 await client.getByLabel("Naziv projekta",{exact:true}).fill(pilotTitle,{timeout:15000});
 await expect(client.getByLabel("Površina m²",{exact:true})).toHaveValue("5.5");
 await client.getByLabel("Grad",{exact:true}).fill("Osijek");
 const scope="Drugi kat bez lifta, uklanjanje stare keramike, odvoz, hidroizolacija i 22 m² novih pločica.";
 await client.getByLabel("Opis radova").fill(scope);
 await checkWidth(client);
 const directory=client.locator("details").filter({has:client.locator("summary").filter({hasText:"Dostupni izvođači za odabir"})});
 await expect(directory).toBeVisible();
 if(!await directory.evaluate(element=>element.open))await directory.locator("summary").click();
 await client.getByRole("checkbox",{name:new RegExp("^"+first)}).check();
 await client.getByRole("checkbox",{name:new RegExp("^"+second)}).check();
 await client.getByRole("button",{name:"Pošalji upit i objavi projekt",exact:true}).click();
 await client.waitForURL(/\/projekt\/[a-f0-9-]+(?:\?.*)?$/,{timeout:20000});
 const pilotPath=new URL(client.url()).pathname,pilotId=pilotPath.split("/").pop();
 await expect(client.getByRole("heading",{name:pilotTitle,exact:true})).toBeVisible();

 const project=ok(await owner.db.from("projects").select("city,area_m2,description").eq("id",pilotId).single(),"Project persisted");
 assert.deepEqual(project,{city:"Osijek",area_m2:5.5,description:scope});
 const partner=client.getByLabel("Privatni razgovor s izvođačem");
 await expect(partner).toHaveValue("");
 await partner.selectOption(contractor.id);
 await send(client,"Samo za ekipu A");
 await partner.selectOption(other.id);
 await expect(client.getByText("Samo za ekipu A")).toHaveCount(0);
 await send(client,"Samo za ekipu B");
 for(const [actor,letter,price] of [[contractor,"A","20"],[other,"B","25"]]){
  const worker=await session(actor);
  const card=worker.locator(".item").filter({hasText:"Novi upit za ponudu"}).filter({hasText:pilotTitle});
  await card.getByRole("link",{name:"Javi dostupnost →",exact:true}).click();
  await expect(conversation(worker).getByText("Samo za ekipu "+letter)).toBeVisible();
  await expect(conversation(worker).getByRole("article")).toHaveCount(1);
  await send(worker,"Odgovor "+letter);
  await checkWidth(worker);
  await worker.reload();
  await expect(conversation(worker).getByRole("article")).toHaveCount(2);
  await expect(conversation(worker).getByRole("article").getByText("Odgovor "+letter,{exact:true})).toBeVisible();
  await worker.getByLabel("Naziv rada / materijala",{exact:true}).fill("Testna keramika");
  await worker.getByLabel("Količina",{exact:true}).fill("22");
  await worker.getByLabel("Jedinica",{exact:true}).fill("m²");
  await worker.getByLabel("Cijena po jedinici (€)",{exact:true}).fill(price);
  await worker.getByRole("button",{name:/^Pošalji ponudu klijentu/}).click();
  await expect(worker.getByRole("heading",{name:"Moja ponuda za ovaj projekt"})).toBeVisible({timeout:15000});
  await worker.context().close();
 }
 await client.reload();
 await partner.selectOption(contractor.id);
 await expect(conversation(client).getByText("Odgovor A")).toBeVisible();
 await expect(client.getByText("Odgovor B")).toHaveCount(0);
 await checkWidth(client);
 await client.getByRole("button",{name:new RegExp("^Prihvati: "+first)}).click();
 await expect(client.getByText("Ponuda je prihvaćena.",{exact:true})).toBeVisible();
 await client.reload();
 await expect(client.getByText(/Ponuda prihvaćena ·/)).toBeVisible();
 const statuses=ok(await owner.db.from("quotes").select("status").eq("project_id",pilotId),"Persist decisions");
 assert.deepEqual(statuses.map(q=>q.status).sort(),["accepted","rejected"]);
 console.log("PASS",width,"signup, verification, city, two private threads, two quotes and decision after reload");
}finally{await browser.close()}
