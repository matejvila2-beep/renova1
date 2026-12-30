import assert from "node:assert/strict";
import { chromium, devices, expect } from "@playwright/test";

const targets=[
 ["Kalkulator","/kalkulator"],["Usporedba ponuda","/pilot/osijek-kupaonica/usporedba"],
 ["Radim sam","/radim-sam"],["Privatni planer","/privatni-planer"],["Inspiracija","/inspiracija"],
];
const app=process.env.HOME_TEST_BASE||"http://127.0.0.1:3000";
const price={id:"synthetic-floor",category:"Keramika",item_name:"Postavljanje podnih pločica",unit:"m²",region:"Osijek",price_min_eur:10,price_max_eur:20,scope:"Sintetička cijena za test",includes:[],excludes:[],source_name:"Testni izvor",source_url:"https://example.invalid/test",source_type:"public_price_list",observed_on:"2026-01-01",valid_until:null,confidence:"limited",sample_count:1,price_is_floor:false};
const browser=await chromium.launch();
try{
 for(const [name,settings] of [["iPhone SE",devices["iPhone SE"]],["Pixel 7",devices["Pixel 7"]],["desktop",{viewport:{width:1366,height:900}}],["tablet",{viewport:{width:820,height:850}}]]){
  const ctx=await browser.newContext({...settings,reducedMotion:"reduce"});
  await ctx.route("**/*",route=>{
   const url=new URL(route.request().url());
   if(url.origin===app)return route.continue();
   if(url.hostname==="example.supabase.co"&&url.pathname==="/rest/v1/price_benchmarks")return route.fulfill({json:[price]});
   return route.abort();
  });
  const page=await ctx.newPage();
  await page.goto(app);
  const nav=page.getByRole("navigation",{name:"Glavni izbornik"});
  const trigger=nav.getByRole("button",{name:"Otvori izbornik"});
  const mobile=name==="iPhone SE"||name==="Pixel 7";
  await expect(page.getByRole("link",{name:/Otvori kalkulator/})).toBeInViewport();
  if(mobile){
   await expect(nav.getByRole("link",{name:"Kalkulator",exact:true})).toBeHidden();
   await trigger.click();
   const close=nav.getByRole("button",{name:"Zatvori izbornik"});
   await expect(close).toHaveAttribute("aria-expanded","true");
   for(const [label,href] of targets){
    const link=nav.getByRole("link",{name:label,exact:true});
    await expect(link).toBeInViewport();
    await expect(link).toHaveAttribute("href",href);
    assert.ok((await link.boundingBox()).height>=44);
   }
   await nav.getByRole("link",{name:"Kalkulator",exact:true}).focus();
   await page.keyboard.press("Escape");
   await expect(trigger).toBeFocused();
   await expect(trigger).toHaveAttribute("aria-expanded","false");
   await trigger.click();
  } else {
   for(const [label,href] of targets){
    const link=nav.getByRole("link",{name:label,exact:true});
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href",href);
   }
  }
  const accordions=page.locator("details.home-disclosure");
  await expect(accordions).toHaveCount(3);
  assert.equal(await accordions.locator(":scope > summary").count(),3);
  assert.equal(await page.locator("details.home-disclosure[open]").count(),0);
  if(mobile)await nav.getByRole("button",{name:"Zatvori izbornik"}).click();
  await expect(page.getByText(/Provjeri raspon cijena po gradu/)).toBeVisible();
  await page.getByRole("link",{name:/Otvori kalkulator/}).click();
  await expect(page).toHaveURL(app+"/kalkulator");
  await expect(page.getByRole("heading",{name:/Kalkulator cijene/})).toBeVisible();
  await page.goto(app);
  await page.locator(".hero-entry-budget").getByRole("link",{name:/Za izvođače/}).click();
  const contractorPanel=page.locator("details#za-izvodace");
  await expect(contractorPanel.getByText(/Prije izrade ponude vidi što klijent traži/)).toBeVisible();
  await expect(contractorPanel.getByRole("link",{name:"Isprobaj Pro predložak"})).toHaveAttribute("href","/pretplata#primjer-predloska");
  await contractorPanel.getByRole("link",{name:/Izradi besplatan profil/}).click();
  await expect(page).toHaveURL(app+"/prijava?role=contractor");
  await page.goto(app);
  const expanded=page.locator("details#kako");
  const extraSummary=expanded.locator(":scope > summary");
  await extraSummary.focus();
  await page.keyboard.press("Enter");
  await expect(expanded.getByRole("link",{name:/Započni svoj projekt/})).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(expanded.getByRole("link",{name:/Započni svoj projekt/})).toBeHidden();
  await page.goto(app+"/#kako");
  await expanded.getByRole("link",{name:"Provjeri radove"}).click();
  const checks=expanded.getByRole("checkbox");
  await expect(checks).toHaveCount(5);
  await checks.first().check();
  await expect(expanded.getByRole("progressbar")).toHaveAttribute("value","1");
  await page.goto(app+"/#za-izvodace");
  const contractors=page.locator("details#za-izvodace");
  await expect(contractors.getByRole("link",{name:/Izradi besplatan profil/})).toBeVisible();
  await page.goto(app+"/#inspiracija");
  const ideas=page.locator("details#inspiracija");
  await expect(ideas.getByRole("button",{name:/Kupaonica/})).toBeVisible();
  await ideas.getByRole("button",{name:/Kupaonica/}).click();
  await expect(ideas.getByRole("link",{name:/Pogledaj ideje/})).toHaveAttribute("href",/kupaonica/);
  await page.goto(app+"/");
  if(mobile)await nav.getByRole("button",{name:"Otvori izbornik"}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" horizontal overflow");
  const tools=page.getByRole("region",{name:"Odaberi što ti treba."});
  for(const [,href] of targets)await expect(tools.locator('a[href="'+href+'"]')).toHaveCount(1);
  await nav.getByRole("link",{name:"Kalkulator",exact:true}).click();
  await expect(page).toHaveURL(app+"/kalkulator");
  await expect(page.getByRole("heading",{name:/Kalkulator cijene/})).toBeVisible();
  await page.getByLabel("Grad / područje").selectOption("Osijek");
  await page.getByLabel(/Količina/).fill("4,5");
  await page.getByRole("button",{name:/Dodaj u procjenu/}).click();
  await expect(page.getByText("Osijek · 4,5 m²",{exact:true})).toBeVisible();
  if(mobile){
   await page.goto(app);
   await page.getByRole("region",{name:"Odaberi što ti treba."}).getByRole("link",{name:/Usporedba ponuda/}).click();
   await expect(page).toHaveURL(app+"/pilot/osijek-kupaonica/usporedba");
   await expect(page.getByRole("button",{name:"Isprobaj s primjerom"})).toBeVisible();
  }
  await ctx.close();
 }
 for(const width of [320,375,412]){
  const page=await browser.newPage({viewport:{width,height:820}});
  await page.goto(app);
  const tools=page.getByRole("region",{name:"Odaberi što ti treba."});
  const exterior=tools.getByRole("link",{name:/Fasada, krov i dvorište/});
  await expect(page.locator('a[href="/vanjski-radovi"]')).toHaveCount(1);
  await expect(exterior).toContainText("Bez prijave");
  const calculator=tools.locator('[data-tool="calculator"] a');
  await calculator.focus();
  await page.keyboard.press("Tab");
  await expect(exterior).toBeFocused();
  assert.ok((await exterior.boundingBox()).height>=44);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+" homepage overflow");
  if(width===375)await exterior.click();else await page.keyboard.press("Enter");
  await expect(page).toHaveURL(app+"/vanjski-radovi");
  await expect(page.getByRole("heading",{name:"Fasada i vanjski radovi",exact:true})).toBeVisible();
  for(const name of ["Fasada","Krov","Dvorište"])await expect(page.getByRole("navigation",{name:"Planeri vanjskih radova"}).getByRole("link",{name,exact:true})).toBeVisible();
  await page.close();
 }
 for(const [width,motion] of [[320,"reduce"],[375,"reduce"],[1366,"no-preference"]]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:motion});
  await context.route("**/*",route=>new URL(route.request().url()).origin===app?route.continue():route.abort());
  const page=await context.newPage();
  await page.goto(app);
  await expect(page.getByRole("heading",{name:/Prvo isplaniraj radove/})).toBeInViewport();
  await expect(page.getByRole("link",{name:/Otvori kalkulator/})).toBeInViewport();
  const example=page.locator(".editorial-plan summary");
  await example.scrollIntoViewIfNeeded();
  await expect(example).toBeInViewport();
  await example.click();
  await expect(page.locator(".editorial-plan ol")).toBeVisible();
  await example.click();
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  if(width===1366){
   const links=page.getByRole("navigation",{name:"Glavni izbornik"});
   const account=links.getByRole("link",{name:"Prijavi se"});
   const calc=links.getByRole("link",{name:"Kalkulator",exact:true});
   const center=rect=>rect.y+rect.height/2;
   assert.ok(Math.abs(center(await account.boundingBox())-center(await calc.boundingBox()))<=2,"Desktop account and tools share a row");
   await account.click();
   await expect(page).toHaveURL(app+"/prijava?mode=login");
   await expect(page.getByRole("button",{name:"Prijavi se",exact:true})).toBeVisible();
   await page.goto(app);
  }
  await page.screenshot({path:"artifacts/renova-compass-hero-"+width+".png",animations:"disabled"});
  const art=page.locator(".offer-editorial-art");
  await art.scrollIntoViewIfNeeded();
  const box=await art.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x+box.width*.72,box.y+box.height*.32);
  const tilt=()=>art.evaluate(el=>[el.style.getPropertyValue("--offer-rotate-x"),el.style.getPropertyValue("--offer-rotate-y")]);
  if(motion==="reduce"){
   assert.deepEqual(await tilt(),["",""]);
  }else{
   await expect.poll(async()=>{const [x,y]=(await tilt()).map(parseFloat);return x>0&&x<=4&&y>0&&y<=5;}).toBe(true);
   await page.mouse.move(1,1);
   await expect.poll(tilt).toEqual(["",""]);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const panel=page.getByRole("region",{name:"Gdje si s renovacijom?"});
  const plan=panel.getByRole("button",{name:"Tek planiram"}), offer=panel.getByRole("button",{name:"Imam ponudu"}), diy=panel.getByRole("button",{name:"Radim sam"});
  await expect(plan).toHaveAttribute("aria-pressed","true");
  await offer.focus();await page.keyboard.press("Enter");
  await expect(offer).toBeFocused();
  await expect(offer).toHaveAttribute("aria-pressed","true");
  await expect(panel.getByRole("link",{name:/Vidi primjer usporedbe/})).toHaveAttribute("href","/pretplata?audience=client#primjer-usporedbe");
  if(motion==="reduce")assert.equal(await panel.locator(".compass-answer").evaluate(el=>getComputedStyle(el).animationName),"none");
  else assert.match(await panel.locator(".compass-answer").evaluate(el=>getComputedStyle(el).animationName),/compass-change/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok((await offer.boundingBox()).height>=44);
  await panel.screenshot({path:"artifacts/renova-compass-"+width+".png",animations:"disabled"});
  await diy.click();
  await expect(panel.getByRole("link",{name:/Kreni putem/})).toHaveAttribute("href","/radim-sam");
  await plan.click();
  await panel.getByRole("link",{name:/Procijeni budžet/}).click();
  await expect(page).toHaveURL(app+"/kalkulator");
  await page.goto(app);
  await offer.click();
  await panel.getByRole("link",{name:/Vidi primjer usporedbe/}).click();
  await expect(page.getByRole("heading",{name:"Koja je ponuda za kupaonicu stvarno jeftinija?"})).toBeVisible();
  await page.goto(app);
  await diy.click();
  await panel.getByRole("link",{name:/Kreni putem/}).click();
  await expect(page.getByRole("heading",{name:"Radim sam",exact:true})).toBeVisible();
  await page.goto(app);
  await page.locator(".hero-entry").getByRole("link",{name:/Započni renovaciju/}).click();
  await page.getByRole("link",{name:"Pripremi upit izvođačima"}).click();
  await expect(page).toHaveURL(app+"/novi-projekt#upit-izvodacima");
  await context.close();
 }
}finally{await browser.close();}
console.log("PASS homepage and menu: iPhone/Android-sized emulations, desktop/tablet, Escape, pilot comparison, Osijek 4,5 m²");
