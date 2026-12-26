const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:" + (process.env.INSPIRATION_TEST_PORT || "3102");
const favorites = "renova-inspiration-saved";
const copyLabel = "Kopiraj poveznicu za odabrane ideje";
const home = base+"/inspiracija";

(async()=>{
 const browser=await chromium.launch();
 try {
  for (const width of [375,412]) {
   const sender = await browser.newContext({viewport:{width,height:820},permissions:["clipboard-read","clipboard-write"]});
   const page = await sender.newPage();
   let paidCalls = 0;
   await page.route("https://images.unsplash.com/**", route=>route.abort());
   await page.route("**/api/inspiration/premium/plan", route=>{paidCalls++;return route.fulfill({json:{status:"ready"}});});
   await page.goto(home+"?prostor=kupaonica");
   const controls = page.getByRole("region",{name:"Filtriraj inspiraciju"});
   await controls.getByRole("button",{name:"Kupaonica",exact:true}).waitFor();
   assert.equal(await controls.getByRole("button",{name:"Kupaonica",exact:true}).getAttribute("aria-pressed"),"true");
   await page.getByRole("button",{name:"Favorit: Mali kućni wellness"}).click();
   await page.getByRole("button",{name:"Favorit: Svježina u svakom detalju"}).click();
   await controls.getByRole("button",{name:/Spremljene ideje/}).click();
   await page.getByRole("button",{name:copyLabel}).click();
   await page.getByText("Poveznica je kopirana.",{exact:true}).waitFor();
   const shared=new URL(await page.evaluate(()=>navigator.clipboard.readText()));
   assert.equal(shared.origin,base);
   assert.equal(shared.pathname,"/inspiracija");
   assert.deepEqual([...shared.searchParams],[["ideje","spa-bath,bright-bath"]]);
   assert.equal(await page.getByRole("textbox",{name:"Poveznica za odabrane ideje"}).inputValue(),shared.href);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
   assert.equal(paidCalls,0);

   const receiver = await browser.newContext({viewport:{width,height:820}});
   const other = await receiver.newPage();
   let otherPaidCalls = 0;
   await other.route("https://images.unsplash.com/**", route=>route.abort());
   await other.route("**/api/inspiration/premium/plan", route=>{otherPaidCalls++;return route.fulfill({json:{status:"ready"}});});
   await other.goto(home);
   await other.getByRole("button",{name:"Favorit: Kuhinja koja okuplja"}).click();
   const preexisting=await other.evaluate(key=>localStorage.getItem(key),favorites);
   assert.deepEqual(JSON.parse(preexisting),["soft-kitchen"]);
   await other.goto(shared.href);
   await other.getByRole("heading",{name:"Podijeljene ideje",exact:true}).waitFor();
   const gallery=other.getByRole("region",{name:"Ideje za dom"});
   assert.equal(await gallery.getByRole("article").count(),2);
   assert.equal(await other.getByRole("button",{name:/Favorit:|Spremljene ideje|Kopiraj poveznicu/}).count(),0);
   assert.equal(await other.getByRole("link",{name:/Kreni od ove ideje/}).count(),0);
   assert.equal(await other.evaluate(key=>localStorage.getItem(key),favorites),preexisting);
   assert.equal(await other.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
   await other.goto(home+"?prostor=kuhinja&ideje=spa-bath,spa-bath,unknown,bright-bath");
   await other.getByRole("heading",{name:"Podijeljene ideje",exact:true}).waitFor();
   assert.equal(await gallery.getByRole("article").count(),2);
   await other.goto(home+"?ideje=unknown");
   await other.getByText("U ovoj poveznici nema dostupnih ideja.",{exact:true}).waitFor();
   await other.goto(home+"?ideje=spa-bath&ideje=bright-bath");
   await other.getByText("U ovoj poveznici nema dostupnih ideja.",{exact:true}).waitFor();
   await other.getByRole("link",{name:/Prikaži sve ideje/}).click();
   await other.getByRole("region",{name:"Filtriraj inspiraciju"}).waitFor();
   assert.equal(await gallery.getByRole("article").count(),8);
   assert.equal(await other.evaluate(key=>localStorage.getItem(key),favorites),preexisting);
   assert.equal(otherPaidCalls,0);
   await receiver.close();
   await sender.close();
  }
  console.log("Clipboard, validated read-only shortlist, unchanged recipient favorites and zero Premium calls at 375px and 412px.");
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
