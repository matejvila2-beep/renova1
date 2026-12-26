const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.CALCULATOR_BROWSER_BASE || "http://127.0.0.1:3100";
const observation = {category:"Keramičarski radovi",unit:"m²",region:"Hrvatska",scope:"Rad na spremnoj podlozi",includes:["rad"],excludes:["materijal"],source_name:"Izvor za izolirani test",source_url:"https://example.test/cjenik",source_type:"contractor_price_list",observed_on:"2026-12-26",valid_until:null,confidence:"low",sample_count:1,price_is_floor:false};
const sample = [
  {...observation,id:"a",item_name:"Pločice – samo rad",price_min_eur:10,price_max_eur:20},
  {...observation,id:"b",item_name:"Montaža utičnice na postojećem izvodu",unit:"kom",region:"Osijek",price_min_eur:25,price_max_eur:25},
  {...observation,id:"c",item_name:"Posebne pločice – od",price_min_eur:8,price_max_eur:8,price_is_floor:true},
];
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try {
  for (const width of [375,412,1366]) {
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.route("**/rest/v1/price_benchmarks?*", route=>route.fulfill({json:sample,headers:{"access-control-allow-origin":"*"}}));
   await page.goto(base+"/kalkulator");
   await page.getByLabel("Pretraži radove").fill("plocice");
   assert.equal(await page.locator("#calc-item option").count(),2);
   await page.getByLabel("Stavka radova").selectOption("a");
   await page.locator("#calc-quantity").fill("4,5");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   await page.getByText("Niža procjena",{exact:true}).waitFor();
   assert.match(await page.locator(".calc-total").innerText(),/45,00/);
   assert.match(await page.locator(".calc-total").innerText(),/90,00/);
   await page.getByLabel("Stavka radova").selectOption("c");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   assert.match(await page.locator(".calc-total").innerText(),/Od 53,00/);
   assert.equal(await page.getByText("Viša procjena",{exact:true}).count(),0);
   await page.getByLabel("Pretraži radove").fill("uticnica");
   await page.getByText("Nema rezultata za ovaj pojam.",{exact:true}).waitFor();
   await page.getByLabel("Uključi cjenike iz drugih gradova").check();
   await page.getByText("Objavljena cijena",{exact:true}).waitFor();
   await page.locator("#calc-quantity").fill("1,5");
   assert.equal(await page.getByRole("button",{name:"Dodaj u procjenu"}).isDisabled(),true);
   await page.getByRole("button",{name:"Očisti procjenu"}).click();
   await page.locator("#calc-quantity").fill("2");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   await page.getByText("Zbroj objavljenih cijena",{exact:true}).waitFor();
   assert.match(await page.locator(".calc-total").innerText(),/50,00/);
   assert.equal(await page.getByText("Niža procjena",{exact:true}).count(),0);
   await page.getByLabel("Grad / područje").selectOption("Osijek");
   assert.equal(await page.getByRole("link",{name:/Pripremi projekt/}).getAttribute("href"),"/novi-projekt?city=Osijek");
   await page.getByText("14–28 dana",{exact:true}).waitFor();
   await page.getByLabel("Scenarij radova").selectOption("tile-ready");
   await page.getByText("5–10 dana",{exact:true}).waitFor();
   await page.getByLabel("Površina tlocrta kupaonice (m²)").fill("8");
   await page.getByText(/Za ovaj opseg nema dovoljno pouzdanog raspona/).waitFor();
   await page.getByLabel("Površina tlocrta kupaonice (m²)").fill("5,5");
   await page.getByText("5–10 dana",{exact:true}).waitFor();
   await page.getByLabel(/Ima vlage/).check();
   await page.getByText(/Za ovaj opseg nema dovoljno pouzdanog raspona/).waitFor();
   await page.getByText("Procijeni drugi posao: laminat, klima ili bojanje").click();
   await page.getByText("1–2 radna dana",{exact:true}).waitFor();
   await page.getByText(/48 sati aklimatizacije/).waitFor();
   await page.getByLabel("Laminat je već aklimatiziran prema uputama proizvoda").check();
   assert.equal(await page.getByText(/48 sati aklimatizacije/).count(),0);
   await page.getByLabel("Drugi radovi").selectOption("split");
   await page.getByText("2–4 sata",{exact:true}).waitFor();
   await page.getByLabel(/Jedan uređaj, do 3 m/).uncheck();
   await page.getByText(/trajanje mora procijeniti monter/).waitFor();
   await page.getByLabel("Drugi radovi").selectOption("paint");
   await page.getByText("1–2 radna dana",{exact:true}).waitFor();
   await page.getByLabel("Površina tlocrta prostorije (m²)").fill("25");
   await page.getByText(/potrebno je dogovoriti rok nakon pregleda/).waitFor();
   await page.getByText("Pogledaj što donosi Premium").click();
   await page.getByText("Redoslijed od pripreme do primopredaje").waitFor();
   assert.equal(await page.getByRole("button",{name:/kupi|plati/i}).count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
   await page.getByRole("button",{name:"Spremi u ovoj kartici",exact:true}).click();
   await page.getByText("Procjena je spremljena u ovoj kartici. Ne šalje se na RENOVA račun.",{exact:true}).waitFor();
   const saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("renova:calculator-estimate:v1")));
   assert.deepEqual(saved.lines,[{id:"b",quantity:2}]);
   assert.equal(saved.region,"Osijek");
   await page.unroute("**/rest/v1/price_benchmarks?*");
   await page.route("**/rest/v1/price_benchmarks?*", route=>route.fulfill({json:sample.map(row=>row.id==="b"?{...row,price_min_eur:26,price_max_eur:26}:row),headers:{"access-control-allow-origin":"*"}}));
   await page.reload();
   await page.getByText("Još nema stavki. Odaberi radove i dodaj ih u procjenu.",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Vrati spremljenu procjenu",exact:true}).click();
   assert.match(await page.locator(".calc-total").innerText(),/52,00/);
   assert.equal(await page.getByRole("link",{name:/Pripremi projekt/}).getAttribute("href"),"/novi-projekt?city=Osijek");
   await page.getByRole("button",{name:"Obriši spremljenu kopiju",exact:true}).click();
   assert.match(await page.locator(".calc-total").innerText(),/52,00/);
   await page.reload();
   await page.getByText("Još nema stavki. Odaberi radove i dodaj ih u procjenu.",{exact:true}).waitFor();
   assert.equal(await page.getByRole("button",{name:"Vrati spremljenu procjenu",exact:true}).count(),0);
   await page.close();
  }
  console.log("Chromium calculator smoke: 375/412/1366 px passed.");
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
