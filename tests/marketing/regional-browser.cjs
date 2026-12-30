const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.MARKETING_TEST_BASE||"http://127.0.0.1:3100";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MARKETING_CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 try{
  for(const width of [320,390,1440]){
   const page=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce"});
   await page.route("https://example.supabase.co/**",async route=>route.fulfill({status:200,json:[],headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}}));
   const guide=base+"/renovacija-po-gradovima";
   await page.goto(guide);
   await page.getByRole("heading",{name:"Renovacija po gradovima",exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,width+" guide overflow");
   assert.equal(await page.locator("h1").count(),1);
   await page.keyboard.press("Tab");
   assert.equal(await page.evaluate(()=>document.activeElement?.textContent),"Preskoči navigaciju",width+" skip link");
   await page.keyboard.press("Enter");
   assert.equal(await page.evaluate(()=>document.activeElement?.id),"glavni-sadrzaj");
   await page.goto(base);
   await page.getByRole("link",{name:/Renovacija po gradovima/}).waitFor();
   await page.goto(guide);
   for(const city of ["Osijek","Zagreb","Split","Rijeka"]){
    const link=page.getByRole("link",{name:new RegExp("^"+city+" Otvori kalkulator")});
    await link.click();
    await page.waitForFunction(value=>document.querySelector("#calc-region")?.value===value,city,{timeout:10000});
    assert.equal(new URL(page.url()).searchParams.get("city"),city);
    await page.getByRole("link",{name:/Vodič po gradovima/}).click();
    await page.getByRole("heading",{name:"Renovacija po gradovima",exact:true}).waitFor();
   }
   await page.close();
  }
  console.log("320/390/1440px: regional guide no overflow, one H1, keyboard skip, homepage link and 12 real city calculator handoffs passed.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
