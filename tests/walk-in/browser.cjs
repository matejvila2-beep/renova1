const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const width of [320,375,1366]){
   const page=await browser.newPage({viewport:{width,height:850}});
   const base="http://127.0.0.1:3100/interno/walk-in-proba";
   await page.goto(base);
   for(const [title,match] of [["Otvoren prostor uz zid",/tek nakon provjere širine i odvoda/],["Uska kupaonica i krilo vrata",/klizna vrata prostorije ili kompaktniji zatvoreni tuš/],["Jedan kadar bez dimenzija",/Prvo izmjeri jednu stvar: razmak/]]){
    const link=page.getByRole("link",{name:title,exact:true});
    await link.click();
    await page.getByRole("heading",{name:title,exact:true}).waitFor();
    assert.equal(await link.getAttribute("aria-current"),"page");
    assert.match(await page.getByRole("article").textContent(),match);
    assert.match(await page.getByRole("article").textContent(),/Što ne znamo bez provjere.*Pitanje za izvođača/);
    assert.doesNotMatch(await page.getByRole("article").textContent(),/\d+\s*(cm|mm|€)/);
    assert.equal(await page.locator("form,input,textarea").count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await page.goto(base+"?example=__proto__");
   await page.getByRole("heading",{name:"Otvoren prostor uz zid",exact:true}).waitFor();
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
