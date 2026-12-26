const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=process.env.LOGIN_TEST_BASE||"http://127.0.0.1:3100";
(async()=>{
 const draft="/novi-projekt?city=Osijek&area=18.5";
 const url=base+"/auth/callback?next="+encodeURIComponent(draft);
 const res=await fetch(url,{redirect:"manual"});
 assert.equal(res.status,307);
 const signIn=new URL(res.headers.get("location"));
 assert.equal(signIn.pathname,"/prijava");
 assert.equal(signIn.searchParams.get("mode"),"login");
 assert.equal(signIn.searchParams.get("next"),draft);
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(url);
  await page.getByRole("heading",{name:"Dobro nam došao natrag."}).waitFor();
  await page.getByText(/Ovu poveznicu nismo mogli potvrditi/).waitFor();
  assert.equal(await page.getByText("Ime i prezime",{exact:true}).count(),0);
  assert.equal(await page.getByRole("link",{name:"Vrati se na pripremu projekta"}).getAttribute("href"),draft);
  await page.getByRole("button",{name:"Zaboravljena lozinka?"}).click();
  await page.getByRole("heading",{name:"Vrati pristup računu."}).waitFor();
  await page.close();
  console.log("Expired/missing confirmation enters Croatian sign-in, keeps the project path and offers recovery.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
