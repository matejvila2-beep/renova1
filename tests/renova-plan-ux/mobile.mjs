import assert from "node:assert/strict";
import {AxeBuilder} from "@axe-core/playwright";
import {chromium,webkit,devices} from "@playwright/test";
const engine=process.env.RENOVA_BROWSER==="webkit"?webkit:chromium;
const root=process.env.APP_URL;
if(root!=="http://127.0.0.1:3000")throw Error("Only disposable loopback allowed");
const browser=await engine.launch();
try{
 const context=await browser.newContext({...devices["iPhone 13"],locale:"hr-HR"});
 const page=await context.newPage();
 const scope="main.page";
 async function scan(name){
   const out=await new AxeBuilder({page}).include(scope).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
   const violations=out.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))}));
   assert.deepEqual(violations,[],name+" accessibility issues: "+JSON.stringify(violations));
   const width=await page.locator("main").evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
   assert(width.scroll<=width.client+1,name+" overflows mobile width");
 }
 await page.goto(root+"/pretplata?audience=contractor");
 await page.getByRole("heading",{name:/^Pro: za izvođače/}).waitFor();
 await page.getByText("Plan za Free: do 3 poslane ponude mjesečno.",{exact:true}).waitFor();
 await page.getByText("30 poslanih ponuda mjesečno u testnoj verziji",{exact:true}).waitFor();
 assert.equal(await page.getByRole("heading",{name:/^Premium:/}).count(),0);
 await scan("contractor");
 await page.getByRole("button",{name:"Renoviram dom"}).click();
 await page.getByRole("heading",{name:/^Premium: provjeri ponude/}).waitFor();
 assert.equal(await page.getByRole("heading",{name:/^Pro:/}).count(),0);
 await scan("client");
 await page.getByRole("link",{name:"Isprobaj usporedbu na primjeru"}).click();
 await page.getByRole("heading",{name:"Prije nego prihvatiš ponudu."}).waitFor();
 console.log("Mobile plan audience, limits, Premium demo and axe checks passed.");
}finally{await browser.close();}
