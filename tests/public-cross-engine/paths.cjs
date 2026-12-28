const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");

const live=process.env.PUBLIC_SMOKE_LIVE === "true";
const base=live ? "https://renova-dom.eu" : "http://127.0.0.1:3100";
const observation={
 id:"ed0abdd9-2f79-4348-8671-681249cab810",category:"Keramičarski radovi",unit:"m²",region:"Osijek",
 item_name:"Polaganje zidnih pločica – samo rad",scope:"Lokalna izolirana testna stavka.",
 includes:["rad"],excludes:["materijal"],source_name:"Izolirani test",source_url:"https://example.test/cjenik",
 source_type:"contractor_price_list",observed_on:"2026-12-26",valid_until:null,confidence:"low",sample_count:1,
 price_min_eur:10,price_max_eur:25,price_is_floor:false
};

async function run(engine,options,label){
 const browser=await engine.launch();
 try {
  const context=await browser.newContext({...options,locale:"hr-HR",reducedMotion:"reduce"});
  let blockedWrites=0, step="home";
  await context.route("**/*",route=>{
   const request=route.request();
   if(!["GET","HEAD","OPTIONS"].includes(request.method())){blockedWrites++;return route.abort();}
   if(!live && request.url().includes("/rest/v1/price_benchmarks?"))return route.fulfill({json:[observation],headers:{"access-control-allow-origin":"*"}});
   return route.continue();
  });
  const page=await context.newPage();
  const visit=async(path)=>{
   const response=await page.goto(base+path,{waitUntil:"domcontentloaded"});
   assert.ok(response?.ok(),label+" navigation to "+path+" HTTP "+response?.status());
  };
  const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1),label+" horizontal overrun on "+step);
  try{
   await visit("/");
   await page.getByRole("heading",{name:/Prostor kakav želiš/}).waitFor();
   await noOverflow();
   if(options.isMobile){
    const toggle=page.getByRole("button",{name:"Otvori izbornik"});
    await toggle.click();
    assert.equal(await page.getByRole("button",{name:"Zatvori izbornik"}).getAttribute("aria-expanded"),"true");
    await page.getByRole("button",{name:"Zatvori izbornik"}).click();
   }
   await page.locator(".hero-entry-primary").click();
   step="city";
   const city=page.getByLabel("U kojem je gradu projekt?");
   await city.fill("Đakovo");
   await page.getByRole("button",{name:"Kupaonica",exact:true}).click();
   assert.equal(await city.inputValue(),"Đakovo");
   const nextPath=new URL(page.url());
   assert.equal(nextPath.searchParams.get("city"),"Đakovo");
   assert.equal(nextPath.searchParams.get("room"),"Kupaonica");
   await page.reload({waitUntil:"domcontentloaded"});
   await city.waitFor(); await page.waitForFunction(()=>document.querySelector("#starter-city")?.value==="Đakovo");
   await noOverflow();

   step="inspiration";
   await visit("/inspiracija?prostor=kupaonica");
   const filter=page.getByRole("region",{name:"Filtriraj inspiraciju"});
   assert.equal(await filter.getByRole("button",{name:"Kupaonica",exact:true}).getAttribute("aria-pressed"),"true");
   const gallery=page.getByRole("region",{name:"Ideje za dom"});
   assert.equal(await gallery.getByRole("article").count(),2);
   await page.getByLabel("STIL").selectOption("Minimalistički");
   await page.waitForFunction(()=>document.querySelectorAll(".inspiration-results article").length===1);
   await gallery.getByRole("heading",{name:"Mali kućni wellness"}).waitFor();
   await noOverflow();

   step="calculator";
   await visit("/kalkulator");
   await page.getByLabel("Grad / područje").selectOption("Osijek");
   await page.getByLabel("Pretraži radove").fill("zidnih pločica");
   await page.getByLabel("Stavka radova").selectOption(observation.id);
   await page.locator("#calc-quantity").fill("4,5");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   const estimate=page.locator(".calc-estimate-row");
   await estimate.getByText("Polaganje zidnih pločica – samo rad",{exact:true}).waitFor();
   assert.match(await estimate.innerText(),/4[,.]5 m²/);
   assert.equal(Number((await estimate.getByLabel("Količina (m²)").inputValue()).replace(",",".")),4.5);
   assert.equal(await page.getByRole("link",{name:/Pripremi projekt/}).getAttribute("href"),"/novi-projekt?city=Osijek");
   await noOverflow();
   console.log("PASS "+label+" "+(live?"live public GET":"local production build, synthetic price response")+"; home/nav, Đakovo draft and reload, bathroom+style filters, 4,5 m² estimate, no horizontal overflow; blocked "+blockedWrites+" write attempts");
  } catch(error) {
   throw new Error(label+" failed at "+step+" ("+page.url()+")",{cause:error});
  } finally {await context.close();}
 } finally {await browser.close();}
}
(async()=>{
 const matrix=[
  [webkit,{...devices["iPhone 13"],viewport:{width:375,height:812}},"iPhone-sized WebKit 375px"],
  [chromium,{...devices["Pixel 7"],viewport:{width:412,height:850}},"Android-sized Chromium 412px"],
  [chromium,{viewport:{width:1366,height:900}},"Desktop Chromium 1366px"]
 ];
 const results=await Promise.allSettled(matrix.map(args=>run(...args)));
 for(const result of results)if(result.status==="rejected"){console.error(result.reason);process.exitCode=1;}
})().catch(err=>{console.error(err);process.exitCode=1;});
