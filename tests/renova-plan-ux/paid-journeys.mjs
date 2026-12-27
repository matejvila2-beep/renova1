import assert from "node:assert/strict";
import {AxeBuilder} from "@axe-core/playwright";
import {chromium,webkit,devices} from "@playwright/test";
const engine=process.env.RENOVA_BROWSER==="webkit"?webkit:chromium;
const base=process.env.APP_URL;
if(base!=="http://127.0.0.1:3000")throw Error("Only disposable loopback allowed");
const browser=await engine.launch();
try {
 const context=await browser.newContext({...devices["iPhone 13"],locale:"hr-HR",acceptDownloads:true});
 const page=await context.newPage();
 async function scan(label){
  const result=await new AxeBuilder({page}).include("main").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  const violations=result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))}));
  assert.deepEqual(violations,[],label+" "+JSON.stringify(violations));
  const size=await page.locator("main").evaluate(el=>({offset:el.clientWidth,scroll:el.scrollWidth,offenders:[...el.querySelectorAll("*")].filter(x=>x.getBoundingClientRect().right>el.getBoundingClientRect().right+1).slice(0,6).map(x=>[x.tagName,x.id,x.getBoundingClientRect().right])}));
  assert(size.scroll<=size.offset+1,label+" overflows mobile "+JSON.stringify(size));
 }
 await page.goto(base+"/pretplata?audience=client");
 await page.getByRole("link",{name:"Otvori ogledni Premium projekt"}).click();
 const budget=page.getByLabel("Primjer budžeta u eurima",{exact:true});
 await budget.fill("4500");await page.getByText(/prelazi budžet za 360,00/).waitFor();
 await budget.fill("4860");await page.getByText(/točno je na granici budžeta/).waitFor();
 await scan("Premium project");
 await page.goto(base+"/pretplata?audience=contractor");
 await page.getByRole("link",{name:"Isprobaj kopiranje predloška"}).click();
 await page.getByRole("button",{name:"Kopiraj: Keramika u kupaonici"}).click();
 await page.getByLabel("Količina (m²) · Polaganje pločica",{exact:true}).fill("8");
 await page.getByText(/Ukupno u kopiji: 388,00/).waitFor();
 await page.getByText(/Izvorni predložak ostaje 324,00/).waitFor();
 await scan("Pro workshop");
 const wait=page.waitForEvent("download");
 await page.getByRole("button",{name:"Preuzmi ogledni PDF"}).click();
 const download=await wait;
 assert.equal(download.suggestedFilename(),"RENOVA-ponuda-DEMO-PRO.pdf");
 await page.goto(base+"/dvije-ponude-proba");
 await page.getByRole("button",{name:"Probaj s nejasnim PDV-om i odvozom"}).click();
 await page.getByText("Pitanja za izvođača · ponuda B",{exact:true}).click();
 const draft=await page.getByLabel("Nacrt poruke za ponudu B",{exact:true}).inputValue();
 assert(draft.includes("Odvoz šute: možete li tu stavku ponuditi zasebno"));
 assert(draft.includes("je li PDV uključen ili se ne obračunava"));
 await scan("Quote clarification");
 await page.goto(base+"/kalkulator/premium-plan");
 await page.getByText("Premium još nije u prodaji.",{exact:false}).first().waitFor();
 assert.equal(await page.getByRole("button",{name:"Pokreni testni Checkout"}).count(),0);
 await page.getByRole("link",{name:"Vidi ogledni Premium projekt"}).waitFor();
 await scan("Premium public gate");
 console.log("Verified mobile budget, quote draft, demo PDF, quote follow-up and closed billing UI.");
}finally{await browser.close();}
