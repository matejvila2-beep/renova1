const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:" + (process.env.INSPIRATION_TEST_PORT || "3100");
const endpoint = "**/api/inspiration/premium/plan";
const b64=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url");
const uuid="01234567-89ab-4cde-8012-3456789abcde";

(async()=>{
 const browser=await chromium.launch();
 try {
  if (process.env.INSPIRATION_ASSERT_NO_API === "true") {
   const page = await browser.newPage({viewport:{width:375,height:850}});
   let requests=0;
   await page.route("https://images.unsplash.com/**", route=>route.abort());
   await page.route(endpoint, route=>{ requests++; return route.fulfill({json:{status:"ready"}}); });
   await page.goto(base+"/inspiracija");
   const controls = page.getByRole("region",{name:"Filtriraj inspiraciju"});
   const bathroom = controls.getByRole("button",{name:"Kupaonica",exact:true});
   await bathroom.click();
   assert.equal(await bathroom.getAttribute("aria-pressed"),"true");
   await page.getByText("Client Premium · Uskoro dostupno",{exact:true}).waitFor();
   await page.getByRole("heading",{name:"2. Popis materijala"}).waitFor();
   await page.waitForLoadState("networkidle");
   assert.equal(requests,0,"Public sample must not fetch the test-only plan API");
   assert.equal(await page.getByRole("button",{name:"Složi plan"}).count(),0);
   console.log("Public sample and usable gallery with zero test API requests.");
   // A reduced-motion preference must not change the controls, focus or room destination.
   for (const reducedMotion of ["no-preference", "reduce"]) {
    const home = await browser.newPage({viewport:{width:375,height:850}, reducedMotion, isMobile:true, hasTouch:true});
    try {
     await home.route("https://images.unsplash.com/**", route=>route.abort());
     await home.goto(base+"/");
     const ideas = home.locator("details#inspiracija");
     const summary = ideas.locator("summary");
     await summary.tap();
     assert.equal(await ideas.evaluate(el=>el.open),true);
     const bath = ideas.getByRole("button",{name:/Kupaonica/});
     await bath.focus();
     await bath.press("Enter");
     await ideas.locator(".space-visual-image[data-space='2']").waitFor();
     assert.equal(await bath.getAttribute("aria-pressed"),"true");
     assert.equal(await bath.evaluate(el=>document.activeElement===el),true);
     assert.equal(await ideas.getByRole("link",{name:"Pogledaj ideje za ovaj prostor",exact:true}).getAttribute("href"),"/inspiracija?prostor=kupaonica");
     const animation = await ideas.locator(".space-visual-image").evaluate(el=>getComputedStyle(el).animationName);
     assert.equal(animation.includes("renova-space-in"),reducedMotion==="no-preference");
     assert.equal(await home.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
     await summary.tap();
     assert.equal(await ideas.evaluate(el=>el.open),false);
    } finally {await home.close();}
   }
   await page.goto(base+"/");
   const roomIdeas=page.locator("details#inspiracija");
   await roomIdeas.locator("summary").click();
   await roomIdeas.getByRole("button",{name:/Kupaonica/}).click();
   await roomIdeas.getByRole("link",{name:"Pogledaj ideje za ovaj prostor",exact:true}).click();
   await page.waitForURL(/\/inspiracija\?prostor=kupaonica$/);
   const entered=page.getByRole("region",{name:"Filtriraj inspiraciju"});
   await entered.getByRole("button",{name:"Kupaonica",exact:true}).waitFor();
   assert.equal(await entered.getByRole("button",{name:"Kupaonica",exact:true}).getAttribute("aria-pressed"),"true");
   assert.equal(await page.getByRole("region",{name:"Ideje za dom"}).getByRole("article").count(),4);
   await page.reload();
   assert.equal(await entered.getByRole("button",{name:"Kupaonica",exact:true}).getAttribute("aria-pressed"),"true");
   await page.goto(base+"/inspiracija?prostor=kupaonica&prostor=kuhinja");
   await entered.getByRole("button",{name:"Sve",exact:true}).waitFor();
   assert.equal(await entered.getByRole("button",{name:"Sve",exact:true}).getAttribute("aria-pressed"),"true");
   return;
  }
  for (const width of [375,412,1366]) {
   const context=await browser.newContext({viewport:{width,height:850}});
   const page=await context.newPage();
   await page.route("https://images.unsplash.com/**", route=>route.abort());
   await page.route(endpoint, route=>route.fulfill({status:404,json:{status:"unavailable"}}));
   await page.goto(base+"/inspiracija");
   const controls = page.getByRole("region",{name:"Filtriraj inspiraciju"});
   await page.getByRole("link",{name:/Pregledaj ideje/}).click();
   await controls.getByRole("button",{name:"Kupaonica",exact:true}).click();
   assert.equal(await controls.getByRole("button",{name:"Kupaonica",exact:true}).getAttribute("aria-pressed"),"true");
   const gallery=page.getByRole("region",{name:"Ideje za dom"});
   assert.equal(await gallery.getByRole("article").count(),4);
   await page.getByLabel("STIL").selectOption("Minimalistički");
   assert.equal(await gallery.getByRole("article").count(),1);
   const favorite=gallery.getByRole("button",{name:"Favorit: Mali kućni wellness"});
   await favorite.click();
   assert.equal(await favorite.getAttribute("aria-pressed"),"true");
   await page.reload();
   await controls.getByRole("button",{name:/Spremljene ideje/}).click();
   await favorite.waitFor();
   assert.equal(await gallery.getByRole("article").count(),1);
   assert.equal(await favorite.getAttribute("aria-pressed"),"true");
   await page.getByText("Client Premium · Uskoro dostupno",{exact:true}).waitFor();
   await page.getByRole("heading",{name:"2. Popis materijala"}).waitFor();
   await page.getByRole("heading",{name:"3. Prilagodi svom prostoru"}).waitFor();
   assert.equal(await page.getByRole("button",{name:/plati|kupi|složi plan/i}).count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
   await context.close();
  }
  const access = await browser.newContext();
  const ready=await access.newPage();
  let requests=0;
  await ready.route("https://images.unsplash.com/**", route=>route.abort());
  await ready.route(endpoint, route=>{
   if(route.request().method()==="GET")return route.fulfill({json:{status:"ready"}});
   requests++;
   const {room,scope}=route.request().postDataJSON();
   assert.deepEqual({room,scope},{room:"kitchen",scope:"renovation"});
   if(requests===2)return route.fulfill({status:403,json:{status:"locked"}});
   return route.fulfill({json:{status:"ready",room,scope,title:"Izolirani plan: kuhinja",phases:[{title:"Mjere",steps:["Izmjeri slobodan zid"],materials:["Uzorak podne obloge"],verify:["Provjeri širinu prolaza"]}],note:"Primjer ugovora API-ja."}});
  });
  await ready.goto(base+"/inspiracija");
  const plan=ready.getByRole("form",{name:"Pripremi osobni plan"});
  await plan.waitFor();
  await plan.getByLabel("Prostorija").selectOption("kitchen");
  await plan.getByLabel("Opseg").selectOption("renovation");
  await plan.getByRole("button",{name:"Složi plan"}).click();
  await ready.getByRole("heading",{name:"Izolirani plan: kuhinja"}).waitFor();
  await ready.getByText("Provjeri širinu prolaza",{exact:true}).waitFor();
  await plan.getByRole("button",{name:"Složi plan"}).click();
  await ready.getByText(/Pristup osobnom planu trenutačno nije dostupan/).waitFor();
  assert.equal(await ready.getByRole("heading",{name:"Izolirani plan: kuhinja"}).count(),0);
  await access.close();

  const counts=async()=>await (await fetch("http://127.0.0.1:3107/fixture-counts")).json();
  const before=await counts();
  const contractor=await browser.newContext();
  const token=b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:uuid,aud:"authenticated",role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})+".eHl6";
  const cookie="base64-"+b64({access_token:token,refresh_token:"fixture-only",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user:{id:uuid,user_metadata:{role:"client"}}});
  await contractor.addCookies([{name:"sb-127-auth-token",value:cookie,url:base}]);
  const view=await contractor.newPage();
  let touchPremium=0;
  await view.route("https://images.unsplash.com/**", route=>route.abort());
  await view.route(endpoint, route=>{touchPremium++;return route.fulfill({json:{status:"ready"}});});
  const response=await view.goto(base+"/inspiracija");
  const html=await response.text();
  assert.doesNotMatch(html,/Premium za klijente|Primjer plana: osvježenje/);
  await view.getByRole("heading",{name:"Mali kućni wellness"}).waitFor();
  assert.equal(await view.getByRole("link",{name:/Kreni od ove ideje/}).count(),0);
  assert.equal(await view.getByRole("button",{name:/Favorit:|Spremljene ideje|Kopiraj poveznicu/}).count(),0);
  assert.equal(await view.getByRole("link",{name:/Nadzorna ploča/}).getAttribute("href"),"/dashboard");
  assert.equal(touchPremium,0);
  const after=await counts();
  assert.ok(after.user>before.user && after.profile>before.profile,"SSR used real cookie path, verified user then authoritative profile fixture");
  await contractor.close();
  console.log("Inspiration gallery, free favorites, sample, fake gated API contract and contractor suppression passed in Chromium.");
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
