import assert from "node:assert/strict";
import {chromium,webkit,devices} from "@playwright/test";
const base=process.env.APP_URL;
if(base!=="http://127.0.0.1:3000")throw Error("Only disposable loopback allowed");
const engine=process.env.RENOVA_BROWSER==="webkit"?webkit:chromium;
const browser=await engine.launch();
const fields=["demo","haul","water","seal","tile","fit","total"];
const fixture={A:["480","180","1020","470","1730","980","4860"],B:["480","180","1020","470","1430","880","4460"]};
try {
 const context=await browser.newContext({...devices["iPhone 13"],locale:"hr-HR"});
 const page=await context.newPage();
 await page.goto(base+"/sken-usporedba-proba");
 const terms=page.getByRole("checkbox",{name:/Potvrđujem isti opseg/});
 assert(!await terms.isEnabled());
 for(const key of ["A","B"]){
  const pane=page.getByRole("region",{name:"Sken ponude "+key});
  await pane.getByRole("button",{name:"Učitaj ogledni sken "+key}).click();
  await pane.getByText("Potvrđenih redaka: 0 od 7.",{exact:true}).waitFor({timeout:38000});
  for(const [index,name] of fields.entries()){
   const input=pane.locator("#"+key+"-amount-"+name);
   await input.fill(fixture[key][index]);
   await input.locator("..").getByRole("checkbox",{name:"Potvrdi prema slici",exact:true}).check();
  }
  await pane.getByRole("checkbox",{name:/iznosi konačni/}).check();
 }
 assert(await terms.isEnabled());
 await page.getByText("Potpuno provjereno ponuda: 2 od 2",{exact:true}).waitFor();
 const size=await page.locator("main").evaluate(el=>({offset:el.clientWidth,scroll:el.scrollWidth}));
 assert(size.scroll<=size.offset+1,"reviewed scan form must fit mobile viewport: "+JSON.stringify(size));
 assert.equal(await page.getByRole("link",{name:/Prijeđi na ponudu B/}).getAttribute("href"),"#sken-ponuda-B");
 await terms.check();
 await page.getByRole("heading",{name:/Ponuda B niža je za 400,00/}).waitFor();
 const b=page.getByRole("region",{name:"Sken ponude B"});
 await b.getByRole("button",{name:"Ukloni sken ponude B"}).click();
 await b.getByRole("button",{name:"Zadrži sken B"}).click();
 await page.getByRole("heading",{name:/Ponuda B niža je za 400,00/}).waitFor();
 await b.getByRole("button",{name:"Ukloni sken ponude B"}).click();
 await b.getByRole("button",{name:"Ukloni sken i potvrde B"}).click();
 await b.getByRole("status").filter({hasText:"Sken ponude B i potvrde uklonjeni su iz ove probe."}).waitFor();
 await page.getByText("Potpuno provjereno ponuda: 1 od 2",{exact:true}).waitFor();
 assert.equal(await b.getByText("Prikaži izvorne stranice ponude B",{exact:true}).count(),0);
 assert.equal(await page.getByRole("button",{name:"Preuzmi sažetak usporedbe"}).count(),0);
 await b.getByRole("button",{name:"Probaj B bez odvoza"}).click();
 await b.getByText("Potvrđenih redaka: 0 od 7.",{exact:true}).waitFor({timeout:38000});
 assert(!await terms.isEnabled());
 await page.getByRole("heading",{name:"Razlika još nije izračunata",exact:true}).waitFor();
 console.log("Verified manually confirmed amounts, same scope, €400 difference and blocked incomplete replacement.");
}finally{await browser.close();}
