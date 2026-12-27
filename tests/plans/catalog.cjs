const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=process.env.MARKETING_TEST_BASE||"http://127.0.0.1:3100";
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:375,height:844}});
  const requests=[];
  page.on("request",r=>{if(/api\/billing|checkout/.test(r.url()))requests.push(r.url());});
  const response=await page.goto(base+"/pretplata?audience=client");
  const html=await response.text();
  assert.ok(html.includes("Premium: detaljniji plan radova i budžeta"),"client content already in the first HTML");
  const client=page.getByRole("region",{name:"RENOVA za klijente"});
  await client.getByRole("heading",{name:"Premium: detaljniji plan radova i budžeta"}).waitFor();
  await client.getByText("Kupnja još nije dostupna.",{exact:true}).waitFor();
  await client.getByText("PREMIUM ZA KLIJENTE · USKORO DOSTUPNO",{exact:true}).waitFor();
  assert.equal(await client.getByRole("link",{name:"Otvori besplatni kalkulator"}).getAttribute("href"),"/kalkulator");
  assert.equal(await client.getByRole("link",{name:"Započni svoj projekt"}).getAttribute("href"),"/novi-projekt");
  assert.equal(await client.getByRole("link",{name:"Primjer plana prostora"}).getAttribute("href"),"/inspiracija#studio-title");
  assert.equal(await client.getByRole("link",{name:"Primjer plana troškova"}).getAttribute("href"),"/kalkulator#calc-premium-title");
  assert.equal(await page.getByRole("heading",{name:"Pro: za izvođače koji šalju više ponuda"}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true);
  await page.getByRole("button",{name:"Izvodim radove"}).click();
  await page.getByRole("heading",{name:"Pro: za izvođače koji šalju više ponuda"}).waitFor();
  await page.getByText("PRO ZA IZVOĐAČE · USKORO DOSTUPNO",{exact:true}).waitFor();
  assert.equal(await page.getByRole("heading",{name:"Premium: detaljniji plan radova i budžeta"}).count(),0);
  await page.reload();
  await page.getByRole("heading",{name:"Pro: za izvođače koji šalju više ponuda"}).waitFor();
  await page.getByRole("button",{name:"Renoviram dom"}).click();
  await page.getByRole("heading",{name:"Premium: detaljniji plan radova i budžeta"}).waitFor();
  assert.deepEqual(requests,[]);
  console.log("Public plans: server-correct client landing, distinct contractor Pro, demo links and no checkout requests.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
