const assert=require("node:assert/strict");const {chromium}=require("playwright");
const base=process.env.APP_URL||"http://127.0.0.1:3167";
assert.equal(new URL(base).hostname,"127.0.0.1");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 try{
 for(const width of [390,1440]){
   for(const storedConsent of [null,"accepted"]){
    const c=await browser.newContext({viewport:{width,height:844},isMobile:width<500});
    if(storedConsent)await c.addInitScript(v=>{localStorage.setItem("renova_analytics_consent_v1",v)},storedConsent);
    const calls=[];
    await c.route("**/*",route=>{
      const r=route.request(),u=new URL(r.url());
      if(u.pathname.includes("site_pageviews")){calls.push(u.pathname);return route.abort();}
      if(u.origin===base)return route.continue();
      return route.abort();
    });
    const page=await c.newPage();
    for(const path of ["/","/kalkulator","/pretplata?audience=client","/prijava"]){
      const response=await page.goto(base+path,{waitUntil:"networkidle"});assert.equal(response.status(),200);
      assert.equal(await page.evaluate(()=>sessionStorage.getItem("renova_analytics_session_v1")),null);
      assert.equal(response.headers()["x-content-type-options"],"nosniff");
    }
    assert.deepEqual(calls,[],"No telemetry request, even with synthetic stale consent value");
    await c.close();
   }
   console.log("PASS disabled analytics, no session creation/no writes, public route response headers at "+width+"px.");
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
