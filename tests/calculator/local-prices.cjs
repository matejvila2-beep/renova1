const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.CALCULATOR_BROWSER_BASE||"http://127.0.0.1:3100";
(async()=>{
 const rows=await (await fetch(base+"/api/local-prices")).json();
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 assert.ok(rows.every(r=>r.region!=="Hrvatska"&&r.price_min_eur>0&&r.price_max_eur>=r.price_min_eur&&r.source_url.startsWith("http")));
 const keys=new Set(rows.map(r=>JSON.stringify([r.region,r.category,r.item_name,r.unit])));
 assert.ok(keys.size>=316);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  for(const width of [320,390,1440]){
   const page=await browser.newPage({viewport:{width,height:844}});
   await page.goto(base+"/kalkulator");
   await page.waitForSelector(".calc-shell[aria-busy=false]");
   const city=page.locator("#calc-region");
   assert.equal(await page.locator("#calc-item").count(),0);
   const cities=await city.locator("option").evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean));
   for(const name of cities){
    await city.selectOption(name);
    const ids=await page.locator("#calc-item option").evaluateAll(nodes=>nodes.map(n=>n.value));
    assert.deepEqual(ids,rows.filter(r=>r.region===name).map(r=>r.id));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+" "+name);
   }
   await city.selectOption("Osijek");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   const total=page.locator(".calc-total");
   const before=await total.innerText();
   await city.selectOption("Split");
   assert.equal(await total.count(),0);
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   await city.selectOption("Osijek");
   assert.equal(await total.innerText(),before);
   assert.equal(await page.locator(".calc-estimate-row").count(),1);
   console.log(width,cities.length,rows.length,keys.size);
   await page.close();
  }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
