const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:3100";
const id = "01234567-89ab-4cde-8012-3456789abcde";
const project = {id:"11111111-1111-4111-8111-111111111111",client_id:"client",title:"Obnova kupaonice",property_type:"Kupaonica",city:"Osijek",area_m2:7,budget_eur:4300,status:"open",progress_percent:0,description:"Demontaža kade i ugradnja tuša. Zamjena podnih pločica i hidroizolacija. Pločice nabavlja klijent. Željeni početak u rujnu."};
const b64=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url");
const t=Math.floor(Date.now()/1000);
const token=b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:id,exp:t+3600})+".eHl6";
const value="base64-"+b64({access_token:token,refresh_token:"fixture-only",expires_at:t+3600,expires_in:3600,token_type:"bearer",user:{id}});

(async()=>{
 const browser=await chromium.launch();
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
   page.setDefaultTimeout(25000);
   const writes=[];
   let role="contractor";
   await page.context().addCookies([{name:"sb-example-auth-token",value,url:base}]);
   await page.route("**/*",route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin===base)return route.continue();
    if(url.origin!=="https://example.supabase.co")return route.abort();
    const resource=url.pathname.split("/").pop();
    if(req.method()==="POST"){
     writes.push([resource,req.postDataJSON()]);
     return route.fulfill({status:400,json:{message:"Fixture only"}});
    }
    const rows={
     user:{id},profiles:{id,role,full_name:"Iva Kovač"},
     contractor_profiles:[{user_id:id,service_areas:["Osijek"],services:["Keramika"],company_name:"Primjer"}],
     contractor_subscriptions:[{plan:"free",status:"free"}],
     projects:role==="client"?[{...project,status:"in_progress",client_id:id}]:url.searchParams.has("id")?[project]:[project,{...project,id:"2",title:"Obnova kuhinje",city:"Split"}]
    };
    return route.fulfill({json:rows[resource]||[]});
   });
   const capture=async (name,selector)=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
    if(process.env.SHOTS)await page.locator(selector).screenshot({path:process.env.SHOTS+"/"+name+width+".png"});
   };
   await page.goto(base+"/dashboard");
   await page.getByText("Obnova kuhinje",{exact:true}).first().waitFor();
   await page.getByRole("button",{name:"Moje područje (1)"}).click();
   assert.equal(await page.getByRole("heading",{name:"Obnova kuhinje"}).count(),0);
   await capture("leads","main");
   await page.getByRole("link",{name:"Pogledaj projekt",exact:true}).click();
   await page.locator("#quote-name-0").fill("Postavljanje podnih pločica");
   await page.locator("#quote-unit-0").fill("m²");
   await page.locator("#quote-quantity-0").fill("0");
   await page.locator("#quote-price-0").fill("35,50");
   const send=page.getByRole("button",{name:/Pošalji ponudu klijentu/});
   assert.ok(await send.isDisabled());
   await page.locator("#quote-quantity-0").fill("7");
   await page.getByLabel("Cijena uključuje PDV").uncheck();
   await page.getByLabel("Opis ponude").fill("Uključeni su polaganje i fugiranje. Pločice osigurava klijent. Početak radova prema dogovoru.");
   assert.match(await send.innerText(),/310,63/);
   await capture("offer","#sastavi-ponudu");
   assert.equal(writes.length,0);
   await send.click();
   await page.locator("#sastavi-ponudu").getByRole("alert").waitFor();
   assert.equal(writes.length,1);
   assert.equal(writes[0][0],"submit_contractor_quote");
   assert.equal(writes[0][1].p_total_eur,310.63);
   assert.equal(await page.locator("#quote-quantity-0").inputValue(),"7");
   role="client";
   await page.reload();
   await page.getByText(/Provjera prije primopredaje/).click();
   assert.equal(await page.locator("#sastavi-ponudu").count(),0);
   await page.getByLabel(/Pregledaj svaku stavku/).check();
   await page.getByLabel("Ukupna cijena ponude (€)",{exact:true}).fill("310.63");
   await page.getByRole("button",{name:/Dodaj stavku .*do 20/}).click();
   const externalLines=page.getByLabel("Točan naziv stavke",{exact:true});
   assert.equal(await externalLines.count(),2);
   await externalLines.last().fill("Hidroizolacija");
   assert.equal(await externalLines.first().inputValue(),"");
   assert.equal(writes.length,1);
   await page.close();
   console.log("PASS",width,"profile city filter, brief, validation, VAT, intercepted submission, role-specific handover");
  }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
