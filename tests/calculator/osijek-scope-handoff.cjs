const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:3100";
const data = {category:"Keramičarski radovi",unit:"m²",region:"Osijek",scope:"izolirani test",includes:["rad"],excludes:["materijal"],source_name:"SUPPLIER-FIXTURE",source_url:"https://example.test/never-transfer",source_type:"contractor_price_list",observed_on:"2026-12-26",valid_until:null,confidence:"low",sample_count:1,price_is_floor:false,price_min_eur:1234,price_max_eur:2345};
const sample = [
  {...data,id:"ed0abdd9-2f79-4348-8671-681249cab810",item_name:"Polaganje zidnih pločica – samo rad"},
  {...data,id:"cde091f7-6e1f-4a72-b20d-ac4507bb5b45",item_name:"Hidroizolacija kupaonice – samo rad"},
  {...data,id:"non-pilot",item_name:"Podopolagački test"},
];

(async()=>{
 const browser=await chromium.launch();
 try {
  for (const width of [375,412,1366]) {
   const context=await browser.newContext({viewport:{width,height:850},permissions:["clipboard-read","clipboard-write"]});
   const page=await context.newPage();
   await page.route("**/rest/v1/price_benchmarks?*", route=>route.fulfill({json:sample,headers:{"access-control-allow-origin":"*"}}));
   await page.goto(base+"/kalkulator");
   const handoff=page.getByRole("link",{name:/Pregledaj opseg kupaonice/});
   assert.equal(await handoff.count(),0);
   await page.getByLabel("Grad / područje").selectOption("Osijek");
   await page.getByLabel("Stavka radova").selectOption(sample[0].id);
   await page.locator("#calc-quantity").fill("18,25");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   await page.getByLabel("Stavka radova").selectOption(sample[1].id);
   await page.locator("#calc-quantity").fill("6,5");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   await page.getByText("U pregled ulazi 2 od 2 stavki.",{exact:true}).waitFor();
   assert.equal(await page.getByText(/Ostale stavke ostaju u kalkulatoru/).count(),0);
   await page.getByLabel("Stavka radova").selectOption("non-pilot");
   await page.getByRole("button",{name:"Dodaj u procjenu"}).click();
   await handoff.waitFor();
   await page.getByText("U pregled ulazi 2 od 3 stavki.",{exact:true}).waitFor();
   await page.getByText(/Ostale stavke ostaju u kalkulatoru/).waitFor();
   await page.getByText(/bez cijena i izvora/).waitFor();
   await page.getByLabel("Grad / područje").selectOption("Zagreb");
   assert.equal(await handoff.count(),0);
   assert.equal(await page.getByRole("link",{name:/Nastavi s ovim radovima/}).getAttribute("href"),"#calc-project-choices");
   await page.getByLabel("Grad / područje").selectOption("Osijek");
   const href=new URL(await handoff.getAttribute("href"),base);
   assert.deepEqual([...href.searchParams], [["radovi","wall-labor:18.25:m2,hydro-labor:6.5:m2"]]);
   assert.equal(href.hash,"#slozi-upit");
   await handoff.click();
   const copy=page.getByRole("button",{name:"Kopiraj opis"});
   await page.getByText("Radovi iz kalkulatora",{exact:true}).waitFor();
   assert.equal(await page.getByLabel("Površina poda", {exact:false}).inputValue(),"");
   assert.equal(await copy.isDisabled(),true);
   await page.getByRole("checkbox",{name:/Hidroizolacija kupaonice/}).uncheck();
   await page.getByLabel("Tko nabavlja materijal?").selectOption("ja");
   await page.getByLabel("Kada bi krenuo s radovima?").selectOption("month");
   await page.getByRole("checkbox",{name:/Pregledao\/la/}).check();
   await page.getByText("Detalji za izvođača",{exact:false}).first().click();
   await page.getByLabel("Pristup, količine i tko nabavlja materijal").fill("Drugi kat bez lifta, pločice nabavljam ja.");
   await copy.click();
   await page.getByText("Opis je kopiran.",{exact:true}).waitFor();
   const copied=await page.evaluate(()=>navigator.clipboard.readText());
   assert.match(copied,/Polaganje zidnih pločica \(rad\): 18,25 m²/);
   assert.match(copied,/Dio ili sav materijal nabavljam ja/);
   assert.match(copied,/PDV.*odvoz|odvoz.*PDV/);
   assert.match(copied,/Napomena za izvođača: Drugi kat bez lifta, pločice nabavljam ja\./);
   assert.match(copied,/U idućih mjesec dana/);
   assert.doesNotMatch(copied,/1234|2345|SUPPLIER|Hidroizolacija|Podopolagački/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
   await page.goto(base+"/pilot/osijek-kupaonica?radovi="+encodeURIComponent("wall-labor:0:m2,wall-labor:301:m2,wall-labor:5:kom,unknown:6:m2"));
   await page.getByRole("heading",{name:/Planiraš obnovu kupaonice/}).waitFor();
   assert.equal(await page.getByText("Radovi iz kalkulatora",{exact:true}).count(),0);
   await context.close();
  }
  console.log("Osijek scoped handoff and clipboard passed in Chromium at 375, 412, and 1366 px.");
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
