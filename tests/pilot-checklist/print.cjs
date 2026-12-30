const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=process.env.MARKETING_TEST_BASE||"http://127.0.0.1:3100";
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{window.countPrint=0;window.print=()=>{window.countPrint++;};});
  const requests=[];
  page.on("request",r=>{if(r.method()!=="GET")requests.push(r.url());});
  await page.goto(base+"/");
  const homeSteps=page.locator("details#kako:not([open])");
  if(await homeSteps.count()) await homeSteps.locator(":scope > summary").click();
  const homeProof=page.getByRole("complementary",{name:"Tko montira sanitarije?"});
  await homeProof.getByText("PRIMJER USPOREDBE · KUPAONICA",{exact:true}).waitFor();
  await homeProof.getByText(/U ovom izmišljenom primjeru/).waitFor();
  const homeLink=homeProof.getByRole("link",{name:/^Isprobaj usporedbu ponuda/});
  assert.equal(await homeLink.getAttribute("href"),"/pilot/osijek-kupaonica/usporedba");
  await homeLink.click();
  await page.getByRole("link",{name:"Pogledaj izmišljeni primjer"}).waitFor();
  assert.equal(await page.locator("#quote-input").count(),0);
  await page.goto(base+"/pilot/osijek-kupaonica/budzet");
  const extra=page.locator(".budget-disclosure");
  const material=page.getByLabel(/Materijal i oprema koje kupujem sam/);
  assert.equal(await material.isVisible(),false);
  await page.getByRole("button",{name:"Isprobaj s primjerom"}).click();
  await page.getByText("Ostaje u budžetu").waitFor();
  await extra.locator("summary").click();
  assert.equal(await material.inputValue(),"450");
  await material.fill("4,50");
  await extra.locator("summary").click();
  assert.equal(await material.isVisible(),false);
  await extra.locator("summary").click();
  assert.equal(await material.inputValue(),"4,50");
  assert.deepEqual(requests,[]);
  console.log("Guests see the fictional comparison link, not private quote input. Budget example works locally.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
