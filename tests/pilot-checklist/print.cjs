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
  await page.goto(base+"/pilot/osijek-kupaonica/usporedba");
  const button=page.getByRole("button",{name:"Ispiši popis pitanja"});
  assert.equal(await button.count(),0);
  await page.getByRole("button",{name:"Isprobaj s primjerom"}).click();
  await page.getByText("Izmišljeni primjer.",{exact:true}).waitFor();
  assert.equal(await button.count(),0);
  await page.getByRole("button",{name:"Očisti unos"}).click();
  await page.getByRole("button",{name:"Potvrdi brisanje"}).click();
  const demolition=page.getByRole("region",{name:"Demontaža i odvoz"});
  await demolition.getByRole("combobox",{name:/^Ponuda A/}).selectOption("yes");
  await demolition.getByLabel(/Iznos \(EUR\)/).fill("631,42");
  await demolition.getByRole("combobox",{name:/^Ponuda B/}).selectOption("unknown");
  const sheet=page.locator(".quote-print-sheet");
  assert.equal(await sheet.isVisible(),false);
  await button.click();
  assert.equal(await page.evaluate(()=>window.countPrint),1);
  await page.emulateMedia({media:"print"});
  await sheet.waitFor();
  await sheet.getByRole("heading",{name:"Ponuda A"}).waitFor();
  await sheet.getByRole("heading",{name:"Ponuda B"}).waitFor();
  await sheet.getByText(/Demontaža i odvoz: je li uključeno/).waitFor();
  assert.ok(!(await sheet.innerText()).includes("631,42"));
  assert.equal(await page.getByRole("heading",{name:"Zajedničke stavke"}).isVisible(),false);
  assert.deepEqual(requests,[]);
  console.log("Privacy-safe pilot print shows only user-relevant checklists, no amounts, demo, forms or writes.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
