const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
 const browser = await chromium.launch();
 try {
  for (const width of [375, 412, 1366]) {
   const page = await browser.newPage({ viewport: { width, height: 900 } });
   const origin = "http://127.0.0.1:3100";
   if(width!==1366)await page.context().grantPermissions(["clipboard-read","clipboard-write"],{origin});
   else await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:()=>Promise.reject(new DOMException("Test denied","NotAllowedError"))}}));
   const base = "http://127.0.0.1:3100/pretplata";
   const sample = page.getByRole("region", { name: "Koja je ponuda za kupaonicu stvarno jeftinija?" });
   await page.goto(origin+"/novi-projekt");
   await page.getByRole("link",{name:/Već imam ponudu/}).click();
   await page.waitForURL(base+"?audience=client#primjer-usporedbe");
   await sample.waitFor();
   await page.getByRole("link", { name: "Primjer usporedbe ponuda" }).click();
   assert.match(page.url(), /#primjer-usporedbe$/);
   const more = await sample.textContent();
   for (const expected of ["3.600 € bez PDV-a", "+260 € bez PDV-a", "+140 € bez PDV-a", "+1.000 €", "5.000 € s PDV-om", "4.800 € s PDV-om", "B je 200 € jeftinija", "svi iznosi su izmišljeni"]) assert.ok(more.includes(expected), expected);
   assert.equal(await sample.locator("form,input").count(), 0);
   const button=sample.getByRole("button",{name:"Kopiraj pitanja"});
   assert.ok((await button.boundingBox()).height>=44);
   await button.click();
   if(width===1366){
    await sample.getByText(/Označi pitanja iznad/).waitFor();
    assert.equal(await sample.getByText(/Jesu li u cijeni hidroizolacija/).evaluate(el=>getComputedStyle(el).userSelect),"text");
   }else{
    await sample.getByText("Pitanja su kopirana.").waitFor();
    const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
    assert.match(clipboard,/hidroizolacija i odvoz šute.*nabavljam ja.*PDV uključen/s);
    assert.doesNotMatch(clipboard,/€|Ponuda A/);
   }
   await page.getByRole("link", { name: "Otvori besplatni kalkulator" }).waitFor();
   assert.match(await page.locator("header.pricing-hero").textContent(), /Kupnja još nije dostupna/);
   assert.ok(await page.locator("body").evaluate(el => el.scrollWidth <= window.innerWidth));
   await page.getByRole("button", { name: "Izvodim radove" }).click();
   assert.equal(await sample.count(), 0);
   assert.equal(await page.getByRole("button",{name:"Kopiraj pitanja"}).count(),0);
   assert.equal(await page.getByRole("link", { name: "Izradi besplatan profil" }).count(), 1);
   await page.getByRole("link", { name: "Pogledaj primjer predloška" }).click();
   await page.getByRole("checkbox", { name: "Uključi i nabavu pločica" }).check();
   await page.getByText("Nabava pločica prema dogovorenom modelu", { exact: true }).waitFor();
   await page.goto(base + "?audience=contractor");
   assert.equal(await sample.count(), 0);
   assert.equal(await page.getByRole("button",{name:"Kopiraj pitanja"}).count(),0);
   await page.close();
  }
 } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exit(1); });
