const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");
const baseline=process.env.BASELINE_LIVE==="true";
const base=baseline?"https://renova-dom.eu":"http://127.0.0.1:3100";

async function check(engine, options, label){
 const browser=await engine.launch();
 try {
  const page=await browser.newPage({...options,reducedMotion:"reduce",locale:"hr-HR"});
  await page.context().route("**/*",route=>{
   if(!["GET","HEAD","OPTIONS"].includes(route.request().method()))return route.abort();
   return route.continue();
  });
  const result=await page.goto(base,{waitUntil:"load"});
  assert.ok(result?.ok());
  await page.getByRole("heading",{name:baseline?/Prostor kakav želiš|Prvo isplaniraj radove/:/Prvo isplaniraj radove/}).waitFor();
  const cta=page.getByRole("link",{name:/ZA KLIJENTE.*Započni renovaciju/i});
  const rect=await cta.boundingBox();
  assert.ok(rect && rect.width>=44 && rect.height>=44,"Primary entry has a large enough touch target");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"No horizontal overflow on the first screen");
  assert.equal(await page.locator("video.cinema-video").count(),0,"No motion video while reduced motion preferred");
  console.log(label+" first-screen target y/bottom/viewport: "+Math.round(rect.y)+"/"+Math.round(rect.y+rect.height)+"/"+(await page.evaluate(()=>window.innerHeight)));

  if(options.isMobile){
   const menu=page.getByRole("button",{name:"Otvori izbornik"});
   const expanded=page.getByRole("button",{name:"Zatvori izbornik"});
   const item=page.getByRole("link",{name:"Kako funkcionira",exact:true});
   const box=await menu.boundingBox();
   assert.ok(box.width>=44&&box.height>=44);
   await menu.focus();
   await page.keyboard.press("Enter");
   await expanded.waitFor();
   await item.focus();
   assert.ok(await item.evaluate(el=>document.activeElement===el && getComputedStyle(el).outlineStyle!=="none"),"Visible keyboard focus within disclosure");
   await page.keyboard.press("Escape");
   if(baseline){
    const escapeClosed=await menu.count()===1&&await menu.getAttribute("aria-expanded")==="false";
    console.log("BASELINE "+label+" Escape closed="+escapeClosed+"; focus restored="+(!escapeClosed?false:await menu.evaluate(el=>document.activeElement===el)));
    if(!escapeClosed)await expanded.click();
   } else {
    await menu.waitFor();
    assert.equal(await menu.getAttribute("aria-expanded"),"false");
    assert.ok(await menu.evaluate(el=>document.activeElement===el),"Escape restores focus to disclosure button");
    await page.keyboard.press("Enter");
    await expanded.waitFor();
    await item.focus();
    await cta.focus();
    await menu.waitFor();
    assert.equal(await menu.getAttribute("aria-expanded"),"false");
    assert.ok(await cta.evaluate(el=>document.activeElement===el),"Leaving nav closes the covering disclosure without stealing focus");
   }
  }
  await cta.click();
  const city=page.getByRole("textbox",{name:"U kojem je gradu projekt?"});
  await city.waitFor();
  const cityBox=await city.boundingBox();
  assert.ok(cityBox.width>=44&&cityBox.height>=44);
  await page.keyboard.press("Tab");
  await city.focus();
  assert.ok(await city.evaluate(el=>document.activeElement===el&&getComputedStyle(el).outlineStyle!=="none"),"City input has a keyboard focus indicator");
  await city.fill("Đakovo");
  const bath=page.getByRole("button",{name:"Kupaonica",exact:true});
  const bathBox=await bath.boundingBox();
  assert.ok(bathBox.width>=44&&bathBox.height>=44);
  await bath.focus();
  await page.keyboard.press("Space");
  assert.equal(await bath.getAttribute("aria-pressed"),"true");
  assert.equal(new URL(page.url()).searchParams.get("city"),"Đakovo");
  assert.equal(new URL(page.url()).searchParams.get("room"),"Kupaonica");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"No horizontal overflow on the first project step");
  console.log("PASS "+label+" (keyboard target, reduced motion, named city and room controls; "+(baseline?"read-only baseline":"patched production build")+")");
 }finally{await browser.close();}
}
(async()=>{
 for(const args of [
 [webkit,{...devices["iPhone 13"],viewport:{width:320,height:568}},"compact iPhone-size WebKit 320×568"],
 [chromium,{...devices["Pixel 7"],viewport:{width:360,height:720}},"Android-size Chromium 360×720"],
 [chromium,{viewport:{width:1280,height:800}},"desktop Chromium 1280×800"]
 ])await check(...args);
})().catch(err=>{console.error(err);process.exitCode=1;});
