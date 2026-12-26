const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");
const base = "http://127.0.0.1:3100";
const observation = {
 id:"ed0abdd9-2f79-4348-8671-681249cab810", category:"Keramičarski radovi", unit:"m²", region:"Osijek",
 item_name:"Polaganje zidnih pločica – samo rad", scope:"Izolirani test",includes:["rad"],excludes:["materijal"],
 source_name:"Izolirani test",source_url:"https://example.test/cjenik",source_type:"contractor_price_list",
 observed_on:"2026-12-26",valid_until:null,confidence:"low",sample_count:1,price_min_eur:10,price_max_eur:25,price_is_floor:false
};

async function run(engine, options, label) {
 const browser=await engine.launch();
 try {
  const page=await browser.newPage({...options,locale:"hr-HR"});
  await page.route("**/rest/v1/price_benchmarks?*", route=>route.fulfill({json:[observation],headers:{"access-control-allow-origin":"*"}}));
  await page.goto(base+"/kalkulator");
  await page.getByLabel("Grad / područje").selectOption("Osijek");
  await page.locator("#calc-quantity").fill("4,5");
  await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
  const estimate=page.locator(".calc-estimate-row");
  const input=estimate.getByLabel("Količina (m²)");
  await estimate.getByText("Osijek · 4,5 m²",{exact:true}).waitFor();
  assert.equal(await input.inputValue(),"4,5");
  const chart=page.getByRole("region",{name:"Vizualni pregled troškova"});
  assert.equal(await chart.isVisible(),false);
  await page.getByText("Raspodjela troškova",{exact:true}).click();
  await chart.getByText(/4,5 m²/).waitFor();
  assert.match(await page.locator(".calc-total").innerText(),/45,00/);
  assert.match(await page.locator(".calc-total").innerText(),/112,50/);
  await input.fill("6.25");
  await input.blur();
  await estimate.getByText("Osijek · 6,25 m²",{exact:true}).waitFor();
  assert.equal(await input.inputValue(),"6,25");
  await page.getByRole("button",{name:"Spremi u ovoj kartici",exact:true}).click();
  const stored=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("renova:calculator-estimate:v1")));
  assert.deepEqual(stored.lines,[{id:observation.id,quantity:6.25}]);
  await page.reload();
  await page.getByRole("button",{name:"Vrati spremljenu procjenu",exact:true}).click();
  await estimate.getByText("Osijek · 6,25 m²",{exact:true}).waitFor();
  assert.equal(await input.inputValue(),"6,25");
  const handoff=new URL(await page.getByRole("link",{name:/Pregledaj opseg kupaonice/}).getAttribute("href"),base);
  assert.equal(handoff.searchParams.get("radovi"),"wall-labor:6.25:m2");
  console.log("PASS "+label+": display 4,5 and 6,25; blur, totals, numeric save/restore and pilot transfer preserved.");
 } finally {await browser.close();}
}

(async()=>{
 for(const args of [
   [webkit,{...devices["iPhone 13"],viewport:{width:375,height:812}},"iPhone-size WebKit 375px"],
   [chromium,{...devices["Pixel 7"],viewport:{width:412,height:850}},"Android-size Chromium 412px"],
   [chromium,{viewport:{width:1366,height:900}},"Desktop Chromium 1366px"]
 ])await run(...args);
})().catch(err=>{console.error(err);process.exitCode=1;});
