const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
 const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
 try {
  for (const width of [320, 375, 390, 412, 1366]) {
   const page = await browser.newPage({ viewport: { width, height: 900 } });
   const origin = "http://127.0.0.1:3100";
   if(width!==1366)await page.context().grantPermissions(["clipboard-read","clipboard-write"],{origin});
   else await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:()=>Promise.reject(new DOMException("Test denied","NotAllowedError"))}}));
   const base = "http://127.0.0.1:3100/pretplata";
   const sample = page.getByRole("region", { name: "Koja je ponuda za kupaonicu stvarno jeftinija?" });
   const requests = [];
   page.on("request", request => { if (/api\/billing|checkout/.test(request.url())) requests.push(request.url()); });
   const direct = await page.goto(base+"?audience=client");
   assert.ok((await direct.text()).includes("Premium za klijente — uskoro"), "Premium in initial HTML");
   const client = page.getByRole("region", { name: "RENOVA za klijente" });
   await client.getByRole("heading", { name: "Besplatno danas" }).waitFor();
   await client.getByText("Provjeri ponude prije nego potpišeš.", { exact: true }).waitFor();
   assert.match(await client.innerText(), /do dvije stvarne ponude za isti projekt/);
   for (const [name, href] of [["Otvori besplatni kalkulator","/kalkulator"],["Radim sam","/radim-sam"],["Započni svoj projekt","/novi-projekt"]]) {
    assert.equal(await client.getByRole("link", { name }).getAttribute("href"), href);
   }
   const checkPublic = async () => {
    assert.equal(await page.locator("main").locator("form, input:not([type=checkbox]), a[href*='checkout']").count(), 0);
    assert.match(await page.locator("main").innerText(), /(?:9,99|19,99)\s*€/);
    assert.match(await page.locator("main").innerText(), /(?:79,99|199,90)\s*€/);
    assert.match(await page.locator("main").innerText(), /uz aktivan paket/);
    assert.ok(await page.locator("body").evaluate(el => el.scrollWidth <= window.innerWidth));
   };
   await page.getByRole("button",{name:"Godišnje",exact:true}).click();
   assert.match(await page.locator(".tier.premium .plan-price").innerText(),/79,99/);
   assert.match(await page.locator(".tier.premium .annual-price").innerText(),/39,89/);
   await page.getByRole("button",{name:"Mjesečno",exact:true}).click();
   await checkPublic();
   await page.goto(origin+"/novi-projekt");
   await page.getByRole("link",{name:/Već imam ponudu/}).click();
   await page.waitForURL(base+"?audience=client#primjer-usporedbe");
   await sample.waitFor();
   await page.getByRole("link", { name: "Primjer usporedbe ponuda" }).click();
   assert.match(page.url(), /#primjer-usporedbe$/);
   const more = await sample.textContent();
   for (const expected of ["IZMIŠLJEN PRIMJER", "Ukupne cijene još nisu usporedive", "Polaganje i fugiranje", "Nije potvrđeno", "Odvoz nije naveden", "Naveden je iznos bez PDV-a", "PDV je uključen"]) assert.ok(more.includes(expected), expected);
   const toggle = sample.getByRole("checkbox", { name: "Uključi pojašnjenje izvođača A" });
   assert.equal(await sample.locator("input").count(), 1);
   assert.equal(await toggle.isChecked(), false);
   await toggle.focus();
   await page.keyboard.press("Space");
   await sample.getByText("Za isti opseg ponuda B je povoljnija.", { exact: true }).waitFor();
   for (const expected of ["Doplata za pod i zidove tuša", "Doplata za utovar i odvoz", "Novi zbroj uključuje PDV"]) assert.ok((await sample.textContent()).includes(expected), expected);
   await checkPublic();
   await toggle.uncheck();
   await sample.getByText("Ukupne cijene još nisu usporedive.", { exact: true }).waitFor();
   const button=sample.getByRole("button",{name:"Kopiraj pitanja"});
   assert.ok((await button.boundingBox()).height>=44);
   await button.click();
   if(width===1366){
    await sample.getByText(/Označi pitanja iznad/).waitFor();
    assert.equal(await sample.getByText(/Je li u cijenu uključena hidroizolacija/).evaluate(el=>getComputedStyle(el).userSelect),"text");
   }else{
    await sample.getByText("Pitanja su kopirana.").waitFor();
    const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
    assert.match(clipboard,/hidroizolacija poda i zidova tuša.*utovar i odvoz šute.*s PDV-om.*nabavljam ja/s);
    assert.doesNotMatch(clipboard,/€|Ponuda A/);
   }
   await page.getByRole("link", { name: "Otvori besplatni kalkulator" }).waitFor();
   assert.match(await page.locator("header.pricing-hero").textContent(), /Kupnja još nije dostupna/);
   assert.ok(await page.locator("body").evaluate(el => el.scrollWidth <= window.innerWidth));
   await page.getByRole("button", { name: "Izvodim radove" }).click();
   await page.getByText("1 nova ponuda mjesečno",{exact:false}).waitFor();
   await page.getByText("15 novih ponuda mjesečno",{exact:false}).waitFor();
   assert.equal(await sample.count(), 0);
   assert.equal(await page.getByRole("button",{name:"Kopiraj pitanja"}).count(),0);
   assert.equal(await page.getByRole("link", { name: "Izradi besplatan profil" }).count(), 1);
   await page.getByRole("link", { name: "Pogledaj primjer predloška" }).click();
   await page.getByRole("checkbox", { name: "Uključi i nabavu pločica" }).check();
   await page.getByText("Nabava pločica prema dogovorenom modelu", { exact: true }).waitFor();
   const documentPreview = page.locator("#pro-document");
   const extra = page.getByRole("checkbox", { name: "Dodaj utovar i odvoz šute" });
   await extra.focus();
   await page.keyboard.press("Space");
   await documentPreview.getByText("Utovar i odvoz šute", {exact:true}).waitFor();
   await documentPreview.getByText("Verzija 02", {exact:true}).waitFor();
   await checkPublic();
   await documentPreview.getByRole("button",{name:"Usporedi s prvom verzijom"}).click();
   await documentPreview.getByText("Pločice nabavlja klijent",{exact:true}).waitFor();
   assert.equal(await documentPreview.getByText("Utovar i odvoz šute",{exact:true}).count(),0);
   await documentPreview.getByRole("button",{name:"Vidi novu verziju"}).click();
   await documentPreview.getByText("Utovar i odvoz šute",{exact:true}).waitFor();
   await documentPreview.getByRole("button",{name:"Kreni ispočetka"}).click();
   assert.equal(await extra.isChecked(),false);
   await page.goto(base + "?audience=contractor");
   assert.equal(await sample.count(), 0);
   assert.equal(await page.getByRole("button",{name:"Kopiraj pitanja"}).count(),0);
   await page.getByRole("heading",{ name:"Pro za izvođače — uskoro" }).waitFor();
   assert.equal(await page.getByRole("link",{ name:"Izradi besplatan profil" }).getAttribute("href"),"/prijava?role=contractor");
   await checkPublic();
   assert.deepEqual(requests, []);
   await page.close();
  }
 } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exit(1); });
