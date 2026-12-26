const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:393,height:852}});
  await page.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
  const origin="http://127.0.0.1:3100", title="Svježina u svakom detalju", sketch="Skica svijetle kupaonice s plavim pločicama u lučnoj tuš-niši i drvenim ormarićem";
  await page.goto(origin+"/inspiracija?prostor=kupaonica");
  await page.getByRole("heading",{name:title}).waitFor();
  await page.getByRole("heading",{name:"Mali kućni wellness"}).waitFor();
  assert.equal(await page.getByRole("heading",{name:"Mirna zona za odmor"}).count(),0);
  const image=page.getByRole("img",{name:sketch});
  await image.scrollIntoViewIfNeeded();
  await page.waitForFunction(alt=>[...document.images].some(i=>i.alt===alt&&i.complete&&i.naturalWidth>0),sketch);
  assert.equal(await image.getAttribute("src"),"/inspiracija/svijetla-kupaonica.svg");
  const existing=page.getByRole("img",{name:"Mali kućni wellness"});
  assert.notEqual(await existing.getAttribute("src"),await image.getAttribute("src"));
  assert.match(await page.getByRole("heading",{name:title}).locator("..").innerText(),/Skica ideje · nije tehnički nacrt/);
  const favorite=page.getByRole("button",{name:"Favorit: "+title});
  await favorite.click();
  await page.reload();
  await favorite.waitFor();
  assert.equal(await favorite.getAttribute("aria-pressed"),"true");
  await page.goto(origin+"/inspiracija?ideje=bright-bath");
  await page.getByRole("heading",{name:title}).waitFor();
  assert.equal(await page.getByRole("heading",{name:"Mali kućni wellness"}).count(),0);
  await page.getByRole("img",{name:sketch}).waitFor();
  console.log("Passed local original sketch render, unique image, public bathroom filter, stable favorites and original shared ID at mobile width.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
