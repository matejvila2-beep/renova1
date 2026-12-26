const assert=require("node:assert/strict");const {chromium,webkit}=require("playwright");
const base="http://127.0.0.1:3100";
(async()=>{for(const [engine,width] of [[webkit,375],[chromium,412],[chromium,1366]]){
 const browser=await engine.launch();try{
 const page=await browser.newPage({viewport:{width,height:812}});
 let writes=0;await page.route("**/*",route=>{if(!["GET","HEAD","OPTIONS"].includes(route.request().method())){writes++;return route.abort();}return route.continue();});
 await page.goto(base);
 await page.locator('a[href="/radim-sam"]:visible').first().click();
 await page.getByRole("heading",{name:"Radim sam",exact:true}).waitFor();
 assert.equal(new URL(page.url()).pathname,"/radim-sam");
 await page.getByText(/ne šalje se upit izvođačima/).waitFor();
 for(const [name,path] of [[/Pregledaj inspiraciju/,"/inspiracija"],[/Otvori kalkulator/,"/kalkulator"],[/Otvori privatni planer/,"/privatni-planer"]]){
 const link=page.getByRole("link",{name});assert.equal(await link.getAttribute("href"),path);assert.ok((await link.boundingBox()).height>=44);
 }
 assert.equal(await page.locator("form").count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 const roomLinks=page.getByRole("navigation",{name:"Ideje po prostoriji"});
 assert.equal(await roomLinks.isVisible(),false);
 await page.getByText("Ideje po prostoriji",{exact:true}).click();
 await roomLinks.waitFor();
 for(const [name,id] of [[/Kupaonica/,"kupaonica"],[/Kuhinja/,"kuhinja"],[/Dnevni boravak/,"dnevni-boravak"]])assert.equal(await roomLinks.getByRole("link",{name}).getAttribute("href"),"/inspiracija?prostor="+id);
 await roomLinks.getByRole("link",{name:/Kupaonica/}).click();
 await page.waitForURL(/prostor=kupaonica$/);
 const bathroom=page.getByRole("button",{name:"Kupaonica",exact:true});
 await bathroom.waitFor();
 assert.equal(await bathroom.getAttribute("aria-pressed"),"true");
 assert.equal(await page.getByRole("region",{name:"Ideje za dom"}).getByRole("article").count(),2);
 assert.equal(writes,0);
 console.log("PASS "+engine.name()+" "+width+"px: home entry, three free destinations, no form or writes.");
 }finally{await browser.close();}}})().catch(err=>{console.error(err);process.exitCode=1;});
