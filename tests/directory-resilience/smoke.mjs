import assert from "node:assert/strict";
import {chromium,expect,devices} from "@playwright/test";
import packagedChromium from "@sparticuz/chromium";
const app=new URL(process.env.APP_URL);
assert.equal(app.origin,"http://127.0.0.1:3000");
const id="8c0addfd-eee0-43a6-a4b5-31d4626daef1",name="Synthetic Osijek contractor";
const row={user_id:id,company_name:name,description:"Synthetic test only",services:["Keramika"],service_areas:["Osijek"],website:null,verified_at:null,logo_path:null,portfolio_paths:[]};
const browser=await chromium.launch({executablePath:await packagedChromium.executablePath(),args:packagedChromium.args,headless:true});
try{
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium"});
 let failList=false, failReviews=true, releaseReviews;
 const gate=new Promise(resolve=>{releaseReviews=resolve;});
 await page.route(url=>url.origin==="http://127.0.0.1:54321",async route=>{
  const url=new URL(route.request().url());
  const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,OPTIONS"};
  if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
  if(url.pathname==="/rest/v1/contractor_profiles")return route.fulfill(failList?{status:400,headers,json:{message:"Synthetic list outage"}}:{status:200,headers,json:[row]});
  if(url.pathname==="/rest/v1/contractor_reviews"){
   if(failReviews){await gate;return route.abort("failed");}
   return route.fulfill({status:200,headers,json:[]});
  }
  return route.fulfill({status:200,headers,json:[]});
 });
 await page.goto(app.origin+"/izvodaci");
 await expect(page.getByRole("link",{name,exact:true})).toBeVisible();
 await expect(page.getByText("Učitavamo ocjene…",{exact:true})).toBeVisible();
 const city=page.getByLabel("Grad ili mjesto radova");
 await city.fill("Osijek");
 await expect(page.getByRole("link",{name,exact:true})).toBeVisible();
 releaseReviews();
 await expect(page.getByText("Ocjene su trenutačno nedostupne.",{exact:true})).toBeVisible({timeout:20000});
 await expect(page.getByRole("link",{name,exact:true})).toHaveAttribute("href","/izvodac/"+id);

 failList=true;failReviews=false;
 await page.reload();
 await expect(page.getByRole("heading",{name:"Imenik je trenutačno nedostupan."})).toBeVisible();
 await city.fill("Zadar");
 await expect(page.getByRole("link",{name:"Započni projekt",exact:true})).toHaveAttribute("href","/novi-projekt?city=Zadar");
 failList=false;
 await page.getByRole("button",{name:"Pokušaj ponovno",exact:true}).click();
 await expect(city).toHaveValue("Zadar");
 await expect(page.getByRole("heading",{name:"Nema izvođača za ovaj odabir",exact:true})).toBeVisible();
 await expect(page.getByRole("link",{name:"Započni projekt",exact:true})).toHaveAttribute("href","/novi-projekt?city=Zadar");
 await city.fill("Osijek");
 await expect(page.getByRole("link",{name,exact:true})).toBeVisible();
 await expect(page.getByText("Još nema objavljenih recenzija.",{exact:true})).toBeVisible();
 console.log("PASS: public mobile listing/filter during slow and failed ratings; inline list retry preserves city and city handoff; true empty reviews.");
}finally{await browser.close();}
