import assert from "node:assert/strict";
import {AxeBuilder} from "@axe-core/playwright";
import {chromium,webkit} from "@playwright/test";
const base=process.env.APP_URL;
if(base!=="http://127.0.0.1:3000")throw Error("Only disposable loopback allowed");
const engine=process.env.RENOVA_BROWSER==="webkit"?webkit:chromium;
const browser=await engine.launch();
try {
 const context=await browser.newContext({viewport:{width:1280,height:840},locale:"hr-HR"});
 const page=await context.newPage();
 await page.goto(base+"/pretplata?audience=client");
 const contractor=page.getByRole("button",{name:"Izvodim radove"});
 const client=page.getByRole("button",{name:"Renoviram dom"});
 await page.getByRole("heading",{name:"Premium: provjeri ponude prije nego odlučiš"}).waitFor();
 let focused=false;
 for(let step=0;step<16&&!focused;step++){
  await page.keyboard.press("Tab");
  focused=await contractor.evaluate(el=>document.activeElement===el);
 }
 assert.equal(focused,true,"keyboard should reach the contractor switch");
 assert.equal(await contractor.evaluate(el=>el.matches(":focus-visible")),true);
 await page.keyboard.press("Space");
 await page.getByRole("heading",{name:"Pro: za izvođače koji šalju više ponuda"}).waitFor();
 assert.equal(await contractor.getAttribute("aria-pressed"),"true");
 assert.equal(await client.getAttribute("aria-pressed"),"false");
 assert.equal(await page.getByRole("heading",{name:/^Premium:/}).count(),0);
 assert.equal(await page.getByRole("link",{name:"Isprobaj kopiranje predloška"}).getAttribute("href"),"/ponude-radionica");
 await page.keyboard.press("Tab");
 assert.equal(await client.evaluate(el=>document.activeElement===el),true);
 await page.keyboard.press("Enter");
 await page.getByRole("heading",{name:/^Premium:/}).waitFor();
 assert.equal(await client.getAttribute("aria-pressed"),"true");
 assert.equal(await page.getByRole("link",{name:"Otvori besplatni kalkulator"}).getAttribute("href"),"/kalkulator");
 for(const width of [1280,768]){
  await page.setViewportSize({width,height:840});
  const size=await page.locator("main").evaluate(el=>({offset:el.clientWidth,scroll:el.scrollWidth}));
  assert(size.scroll<=size.offset+1,"plan comparison exceeds viewport "+width);
 }
 const result=await new AxeBuilder({page}).include("main").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
 assert.deepEqual(result.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);
 console.log("Desktop and tablet: both audiences selectable by keyboard, links remain distinct and pricing fits.");
} finally { await browser.close(); }
