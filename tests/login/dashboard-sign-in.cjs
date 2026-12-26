const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:3100";
const b64=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url");
const id="01234567-89ab-4cde-8012-3456789abcde";

(async()=>{
 const browser=await chromium.launch();
 try {
  for (const expired of [false,true]) {
   const context=await browser.newContext({viewport:{width:390,height:844}});
   const page=await context.newPage();
   let authRequests=0, protectedReads=0;
   await page.route("https://example.supabase.co/**",route=>{
    const url=new URL(route.request().url());
    if(url.pathname==="/auth/v1/user"){
     authRequests++;
     return route.fulfill({status:401,headers:{"access-control-allow-origin":"*"},json:{code:"session_not_found",message:"Synthetic stale session"}});
    }
    protectedReads++;
    return route.fulfill({status:404,headers:{"access-control-allow-origin":"*"},json:{}});
   });
   if(expired){
    const t=Math.floor(Date.now()/1000);
    const token=b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:id,exp:t+3600})+".eHl6";
    const value="base64-"+b64({access_token:token,refresh_token:"fixture-only",expires_at:t+3600,expires_in:3600,token_type:"bearer",user:{id}});
    await context.addCookies([{name:"sb-example-auth-token",value,url:base}]);
   }
   await page.goto(base+"/dashboard");
   await page.waitForURL(/\/prijava\?mode=login&next=/);
   await page.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
   await page.getByLabel("Lozinka",{exact:true}).waitFor();
   assert.equal(new URL(page.url()).searchParams.get("next"),"/dashboard");
   assert.ok(page.url().includes("next=%2Fdashboard"));
   assert.equal(await page.getByText("Ime i prezime",{exact:true}).count(),0);
   assert.equal(protectedReads,0,"No dashboard API reads without a valid user");
   if(expired)assert.ok(authRequests>0,"Synthetic stale cookie was rejected by the fixture Auth endpoint");
   await context.close();
  }
  console.log("Dashboard guest and 401 session reach login with the preserved encoded return at mobile width.");
 } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
