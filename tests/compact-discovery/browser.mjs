import assert from "node:assert/strict";
import { chromium, devices, expect } from "@playwright/test";
const app="http://127.0.0.1:3000";
const id="75d55135-e6cb-4a2d-b9a0-c5a4eaeb27d9";
const contractor={user_id:id,company_name:"Sintetička keramika",description:"Sintetički opis izvođača.",services:["Keramika"],service_areas:["Osijek","Đakovo"],website:"https://example.invalid/",verified_at:null,logo_path:null,portfolio_paths:["fixture/example.svg"]};
const review={id:"review-test",contractor_id:id,rating:5,comment:"Sintetička recenzija.",created_at:"2026-01-01"};
const image='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="70"></svg>';
const browser=await chromium.launch();
try{
 for(const settings of [devices["iPhone SE"],{viewport:{width:1366,height:900}}]){
  const ctx=await browser.newContext({...settings,reducedMotion:"reduce"});
  await ctx.route("**/*",route=>{
   const url=new URL(route.request().url()), request=route.request();
   if(request.method()==="OPTIONS"&&url.hostname==="example.supabase.co")return route.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,OPTIONS"}});
   if(request.method()!=="GET")return route.abort();
   if(url.origin===app)return route.continue();
   if(url.hostname==="example.supabase.co"){
    if(url.pathname==="/rest/v1/contractor_profiles")return route.fulfill({json:(request.headers().accept||"").includes("vnd.pgrst.object")?contractor:[contractor]});
    if(url.pathname==="/rest/v1/contractor_reviews")return route.fulfill({json:[review]});
    if(url.pathname.startsWith("/storage/v1/object/public/contractor-media/"))return route.fulfill({contentType:"image/svg+xml",body:image});
   }
   if(request.resourceType()==="image")return route.fulfill({contentType:"image/svg+xml",body:image});
   return route.abort();
  });
  const page=await ctx.newPage();
  const noOverflow=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  await page.goto(app+"/inspiracija?prostor=kupaonica");
  await expect(page.getByRole("button",{name:"Kupaonica",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.getByLabel("STIL",{exact:true}).selectOption("Mediteranski");
  const tiles=page.getByRole("region",{name:"Ideje za dom"}).locator("article");
  await expect(tiles).toHaveCount(1);
  const card=tiles.first(), summary=card.locator("summary"), note=card.getByText("Svijetle plohe i prirodni akcenti.",{exact:true});
  await expect(card.getByText("nije tehnički nacrt.",{exact:false})).toBeVisible();
  await expect(note).toBeHidden();
  assert.ok((await summary.boundingBox()).height>=44);
  await summary.focus();await page.keyboard.press("Enter");
  await expect(note).toBeVisible();
  await summary.click();
  await expect(note).toBeHidden();
  await expect(card.getByRole("link",{name:/Kreni od ove ideje/})).toHaveAttribute("href",/^\/novi-projekt\?idea=/);
  await card.getByRole("button",{name:/Favorit:/}).click();
  await page.getByRole("button",{name:/Spremljene ideje/}).click();
  await page.getByRole("button",{name:"Kopiraj poveznicu za odabrane ideje"}).click();
  const link=await page.getByLabel("Poveznica za odabrane ideje",{exact:true}).inputValue();
  assert.equal(new URL(link).searchParams.get("ideje"),"bright-bath");
  await page.goto(link);
  await expect(page.getByRole("heading",{name:"Podijeljene ideje"})).toBeVisible();
  await expect(tiles).toHaveCount(1);
  await expect(card.getByRole("button",{name:/Favorit:/})).toHaveCount(0);
  assert.ok(await noOverflow());
  await page.goto(app+"/izvodaci");
  await page.getByLabel("Grad ili mjesto radova").fill("Dakovo");
  await page.getByLabel("Vrsta usluge").selectOption("Keramika");
  await page.getByLabel("Tvrtka ili usluga").fill("Sintetička");
  const result=page.getByRole("article").filter({hasText:"Sintetička keramika"});
  await expect(result).toHaveCount(1);
  await expect(result.getByText("Sintetički opis izvođača.")).toBeHidden();
  await result.locator("summary",{hasText:"Pojedinosti o izvođaču"}).click();
  await expect(result.getByText("Sintetički opis izvođača.")).toBeVisible();
  await expect(result.getByText("Osijek · Đakovo")).toBeVisible();
  assert.ok(await noOverflow());
  await result.getByRole("link",{name:"Pogledaj profil",exact:true}).click();
  await expect(page).toHaveURL(app+"/izvodac/"+id);
  await expect(page.getByRole("heading",{name:"Sintetička keramika",exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:/Otvori obrazac za upit/})).toHaveAttribute("href","/novi-projekt?contractor="+id);
  for(const [label,body] of [["O izvođaču",page.getByText("Sintetički opis izvođača.")],["Galerija radova",page.getByRole("img",{name:/Fotografija radova tvrtke/})],["Recenzije klijenata",page.getByText("Sintetička recenzija.")]]){
   const disclosure=page.locator("summary",{hasText:label});
   await expect(body).toBeHidden();
   assert.ok((await disclosure.boundingBox()).height>=44);
   await disclosure.click();
   await expect(body).toBeVisible();
   assert.ok(await noOverflow());
   await disclosure.click();
   await expect(body).toBeHidden();
  }
  await ctx.close();
 }
}finally{await browser.close();}
console.log("PASS compact public inspiration, shared favorites, filters, directory and profile on phone and desktop");
