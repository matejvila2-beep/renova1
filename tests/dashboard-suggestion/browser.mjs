import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,expect} from "@playwright/test";

const api=new URL(process.env.API_URL);
const app=new URL(process.env.APP_URL);
for(const url of [api,app])assert.ok(url.protocol==="http:"&&["127.0.0.1","localhost"].includes(url.hostname),"Disposable loopback only");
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
 return ok(await owner.db.from("projects").insert({client_id:owner.id,title,property_type:"Kupaonica",city:"Osijek",area_m2:7,status}).select("id").single(),title).id;
}


const empty=await account("SuggestionsEmpty","client");
const owner=await account("SuggestionsProject","client");
const diy=await account("SuggestionsPrivate","client");
const normalTrade=await account("SuggestionsOpenTrade","contractor");
const privateId=ok(await diy.db.from("diy_plans").insert({title:"Synthetic private dashboard plan"}).select("id").single(),"Create disposable plan").id;
const entry=ok(await diy.db.from("diy_plan_entries").insert({plan_id:privateId,title:"Synthetic task",kind:"task"}).select("id").single(),"Create task").id;
const contractor=await account("SuggestionsContractor","contractor");
const projectTitle="Synthetic bathroom with ready quote";
const projectId=await project(owner,projectTitle,"open");
const waitingId=await project(owner,"Synthetic bathroom waiting for first quote","open");
const quoteId=ok(await contractor.db.rpc("submit_contractor_quote",{p_project_id:projectId,p_total_eur:125,p_description:"Synthetic smoke offer",p_items:[{name:"Keramičarski radovi",category:"radovi",quantity:5,unit:"m2",unit_price_eur:20,vat_rate_percent:25,price_includes_vat:false,line_total_eur:125}]}),"Submit a real local quote");
const browser=await chromium.launch();
const start=async(person)=>{
 const context=await browser.newContext({viewport:{width:393,height:852}});
 await context.route("**/*",route=>["127.0.0.1","localhost"].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 const page=await context.newPage();
 await page.goto(new URL("/prijava?mode=login&next=%2Fdashboard",app).href);
 await page.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
 await page.getByLabel("E-mail",{exact:true}).fill(person.email);
 await page.getByLabel("Lozinka",{exact:true}).fill(person.password);
 await page.getByRole("button",{name:"Prijavi se",exact:true}).click();
 await page.waitForURL("**/dashboard");
 return {page,context};
};
try{
 const e=await start(empty);
 const first=e.page.getByRole("region",{name:"Pripremi svoju prvu renovaciju"});
 await expect(first.getByRole("link")).toHaveAttribute("href","/novi-projekt");
 await first.getByText("Cijeli put i savjet",{exact:true}).click();
 await expect(first.getByRole("list").locator("[aria-current=step]")).toHaveText("Odaberi kako krećeš (sada)");
 const idea=e.page.getByRole("region",{name:"Kreni od ideje za prostor"});
 await expect(idea.getByRole("link")).toHaveAttribute("href","/inspiracija");
 await expect(e.page.getByText("Praktičan savjet",{exact:true})).toHaveCount(1);
 await e.context.close();
 const d=await start(diy);
 const privateStep=d.page.getByRole("region",{name:"Nastavi svoj privatni plan"});
 await expect(privateStep.getByRole("link")).toHaveAttribute("href","/moji-planovi/"+privateId);
 await expect(d.page.getByText(projectTitle,{exact:true})).toHaveCount(0);
 await privateStep.getByText("Cijeli put i savjet",{exact:true}).click();
 await expect(privateStep.getByRole("list").locator("[aria-current=step]")).toHaveText("Vodi zadatke i troškove (sada)");
 ok(await diy.db.from("diy_plan_entries").update({is_done:true}).eq("id",entry).select("id").single(),"Finish private task");
 await d.page.reload();
 await expect(d.page.getByRole("region",{name:"Pregledaj dovršene zadatke"})).toBeVisible();
 await d.context.close();
 const trade=await start(normalTrade);
 const matching=trade.page.getByRole("region",{name:"Pregledaj upite u svom području"});
 await expect(matching).toBeVisible();
 await matching.getByRole("link").click();
 await expect(trade.page.getByLabel("Grad",{exact:true})).toHaveValue("__profile_cities__");
 await trade.context.close();
 const p=await start(owner);
 const compare=p.page.getByRole("region",{name:"Pregledaj pristigle ponude"});
 await expect(compare.getByRole("link")).toHaveAttribute("href","/projekt/"+projectId);
 const projectCard=p.page.locator(".item").filter({has:p.page.getByRole("heading",{name:projectTitle,exact:true})});
 const waitingCard=p.page.locator(".item").filter({has:p.page.getByRole("heading",{name:"Synthetic bathroom waiting for first quote",exact:true})});
 await expect(projectCard.getByText("Stigla je ponuda",{exact:true})).toBeVisible();
 await expect(projectCard.getByRole("link",{name:"Pregledaj ponude →"})).toHaveAttribute("href","/projekt/"+projectId+"#ponude");
 await expect(waitingCard.getByText("Još nema ponuda",{exact:true})).toBeVisible();
 await expect(waitingCard.getByRole("link")).toHaveAttribute("href","/projekt/"+waitingId);
 await compare.getByText("Cijeli put i savjet",{exact:true}).click();
 const checklist=p.page.getByRole("region",{name:"Usporedi isto s istim"});
 await expect(checklist).toContainText("PDV");
 await expect(checklist.getByRole("link")).toHaveCount(0);
 await p.page.route(api.origin+"/rest/v1/quotes?**",route=>route.fulfill({status:400,contentType:"application/json",body:JSON.stringify({message:"Disposable outage"})}));
 await p.page.reload();
 await expect(p.page.getByRole("status").filter({hasText:"Dio pregleda nije dostupan."})).toContainText("Ponude");
 await p.page.getByRole("region",{name:"Otvori postojeći projekt"}).getByText("Cijeli put i savjet",{exact:true}).click();
 await expect(p.page.getByRole("region",{name:"Dopuni opis zahvata"})).toBeVisible();
 await expect(p.page.getByRole("region",{name:"Usporedi isto s istim"})).toHaveCount(0);
 await expect(p.page.getByRole("heading",{name:projectTitle})).toBeVisible();
 await expect(projectCard.getByText("Stigla je ponuda",{exact:true})).toHaveCount(0);
 await expect(waitingCard.getByText("Još nema ponuda",{exact:true})).toHaveCount(0);
 await p.page.unroute(api.origin+"/rest/v1/quotes?**");
 await p.page.reload();
 await projectCard.getByRole("link",{name:"Pregledaj ponude →"}).click();
 await expect(p.page.getByRole("heading",{name:"Usporedba ponuda",exact:true})).toBeInViewport({timeout:15000});

 ok(await owner.db.from("quotes").update({status:"accepted"}).eq("id",quoteId).select("id").single(),"Owner accepts quote");
 await p.page.goto(new URL("/dashboard",app).href);
 const work=p.page.getByRole("region",{name:"Nastavi pratiti radove"});
 await expect(work.getByRole("link")).toHaveAttribute("href","/projekt/"+projectId);
 await work.getByText("Cijeli put i savjet",{exact:true}).click();
 const next=p.page.getByRole("region",{name:"Dogovori što slijedi"});
 await expect(next).toContainText("sljedeću fazu i rok");
 await expect(next.getByRole("link")).toHaveCount(0);
 await p.context.close();
 const c=await start(contractor);
 await expect(c.page.getByRole("region",{name:"Moj paket"})).toBeVisible();
 await expect(c.page.getByRole("region",{name:"Nastavi dogovoreni posao"}).getByRole("link")).toHaveAttribute("href","/projekt/"+projectId);
 await expect(c.page.getByText("Praktičan savjet",{exact:true})).toHaveCount(0);
 await c.context.close();
 console.log("Passed genuine Croatian mobile client tips: empty Inspiration, confirmed offer checklist, quote outage neutral fallback with project visible, accepted work planning, and contractor exclusion.");
}finally{await browser.close();}
