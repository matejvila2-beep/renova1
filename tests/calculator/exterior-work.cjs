const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch();
 try {
  for(const width of [375,412,1366]){
   const context=await browser.newContext({viewport:{width,height:900},permissions:["clipboard-read","clipboard-write"]});
   const page=await context.newPage();
   await page.route("https://example.supabase.co/**",r=>r.fulfill({json:[],headers:{"access-control-allow-origin":"*"}}));
   await page.goto("http://127.0.0.1:3100/kalkulator");
   await page.getByRole("link",{name:"Fasada i vanjski radovi"}).click();
   await page.getByRole("heading",{name:"Fasada i vanjski radovi",exact:true}).waitFor();
   assert.equal(await page.getByRole("button",{name:"Kopiraj opis fasade"}).isDisabled(),true);
   await page.getByLabel("Ukupno zidovi (m²)").fill("120,50");
   const holes=page.getByLabel("Prozori i vrata (m², neobavezno)");
   await holes.fill("18,25");
   await page.getByText("Okvirna neto površina: 102,25 m²",{exact:true}).waitFor();
   await holes.fill("121");
   assert.equal(await page.getByRole("button",{name:"Kopiraj opis fasade"}).isDisabled(),true);
   await holes.fill("18,25");
   await page.getByRole("checkbox",{name:"Skela i zaštita okoline"}).check();
   await page.getByRole("button",{name:"Kopiraj opis fasade"}).click();
   await page.getByRole("status").filter({hasText:"Opis fasade je kopiran."}).waitFor();
   const copy=await page.evaluate(()=>navigator.clipboard.readText());
   assert.match(copy,/102,25 m²/);
   assert.match(copy,/Skela i zaštita okoline/);
   assert.doesNotMatch(copy,/Odvoz otpada/);
   assert.equal(await page.locator("body").evaluate(el=>el.scrollWidth<=window.innerWidth),true);
   const facade=page.getByTestId("exterior-envelope");
   const scaffold=page.getByTestId("exterior-scaffold-price");
   assert.equal((await facade.textContent()).trim(),"");
   assert.match(await scaffold.textContent(),/nije uračunata/);
   await page.getByLabel("Obračunska površina fasade (m²)",{exact:true}).fill("100");
   await page.getByLabel("Obračunska površina skele (m², neobavezno)",{exact:true}).fill("120");
   assert.match((await facade.textContent()).replace(/\s/g,""),/4\.500,00€–7\.500,00€/);
   assert.match((await scaffold.textContent()).replace(/\s/g,""),/720,00€–1\.560,00€/);
   await page.getByLabel("Vrsta fasade").selectOption("wool");
   assert.match((await facade.textContent()).replace(/\s/g,""),/6\.000,00€–12\.000,00€/);
   await page.getByLabel("Obračunska površina skele (m², neobavezno)",{exact:true}).fill("0");
   assert.match(await scaffold.textContent(),/veću od nule/);
   assert.match(await facade.textContent(),/bez PDV-a/);
   await page.getByRole("link",{name:"Krov",exact:true}).click();
   await page.waitForFunction(()=>document.querySelector("#calc-search")?.value==="krov");
   assert.match(page.url(),/kalkulator\?radovi=krov/);
   await context.close();
  }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
