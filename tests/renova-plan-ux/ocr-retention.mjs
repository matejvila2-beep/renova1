import assert from "node:assert/strict";
import { chromium,webkit,devices } from "@playwright/test";
const base=process.env.APP_URL;
if(base!=="http://127.0.0.1:3000")throw Error("Only disposable loopback allowed");
const engine=process.env.RENOVA_BROWSER==="webkit"?webkit:chromium;
const browser=await engine.launch();
try{
 const context=await browser.newContext({...devices["iPhone 13"],locale:"hr-HR",acceptDownloads:true});
 const page=await context.newPage();
 const outside=[];
 page.on("request",r=>{if(!r.url().startsWith(base)&&!r.url().startsWith("blob:")&&!r.url().startsWith("data:"))outside.push(r.url());});
 await page.goto(base+"/sken-ponuda-proba");
 await page.getByRole("button",{name:"Isprobaj oglednu fotografiju"}).click();
 const amount=page.getByRole("group",{name:/Izvorni sken · redak/}).filter({hasText:"Hidroizolacija"});
 await amount.waitFor({timeout:38000});
 await amount.getByRole("textbox").fill("471,00");
 await amount.getByRole("checkbox").check();
 await page.getByText("Potvrđeno 1 od 2 prepoznatih iznosa.",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Učitaj ogledni sken"}).click();
 await page.getByRole("button",{name:"Prekini čitanje"}).click({timeout:5000});
 await page.getByText("Prethodno čitanje i potvrde ostale su dostupne.",{exact:false}).waitFor();
 await amount.getByText(/Ručno potvrđeni iznos: 471,00/).waitFor();
 await page.getByRole("button",{name:"Učitaj ogledni sken"}).click();
 await page.getByText("Potvrđeno 0 od 2 prepoznatih iznosa.",{exact:true}).waitFor({timeout:38000});
 assert.deepEqual(outside.filter(url=>/tesseract|traineddata|\.wasm/.test(url)),[],"OCR code and language assets must be same-origin");
 console.log("Verified photo OCR, manual correction, preserved review on cancel and reset after a successful new scan.");
}finally{await browser.close();}
