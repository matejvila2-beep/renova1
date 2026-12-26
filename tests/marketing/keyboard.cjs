const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=process.env.MARKETING_TEST_BASE||"http://127.0.0.1:3100";
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const path of ["/","/kalkulator","/inspiracija","/izvodaci","/o-nama","/pretplata"]){
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
   await page.goto(base+path);
   const name="Preskoči navigaciju";
   await page.getByRole("link",{name,exact:true}).waitFor();
   await page.keyboard.press("Tab");
   assert.equal(await page.evaluate(()=>document.activeElement?.textContent),name,path);
   const position=await page.getByRole("link",{name,exact:true}).boundingBox();
   assert.ok(position&&position.y>=0&&position.x>=0);
   await page.keyboard.press("Enter");
   assert.equal(await page.evaluate(()=>document.activeElement?.id),"glavni-sadrzaj",path);
   assert.ok(page.url().endsWith("#glavni-sadrzaj"));
   await page.close();
  }
  console.log("Six public pages support keyboard skip directly to their main heading.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
