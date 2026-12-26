import assert from "node:assert/strict";
import {chromium,expect,devices} from "@playwright/test";
import packagedChromium from "@sparticuz/chromium";

const app=new URL(process.env.APP_URL);
assert.equal(app.origin,"http://127.0.0.1:3000");
const ids=["8c0addfd-eee0-43a6-a4b5-31d4626daef1","92819d6b-e275-4708-8296-d61767f74f29"];
const names=["Synthetic first company","Synthetic second company"];
const rows=ids.map((user_id,index)=>({user_id,company_name:names[index],description:"Synthetic test only",services:["Keramika"],service_areas:["Osijek"],website:null,verified_at:null,logo_path:null,portfolio_paths:[]}));
const browser=await chromium.launch({executablePath:await packagedChromium.executablePath(),args:packagedChromium.args,headless:true});
try{
 const page=await browser.newPage({...devices["iPhone 13"],defaultBrowserType:"chromium"});
 let reviewErrors=0;
 await page.route(url=>url.origin==="http://127.0.0.1:54321",async route=>{
  const url=new URL(route.request().url());
  const headers={"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"*", "Access-Control-Allow-Methods":"GET,OPTIONS"};
  if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
  if(url.pathname==="/rest/v1/contractor_profiles"){
   const uid=url.searchParams.get("user_id");
   const result=uid?rows.filter(row=>"eq."+row.user_id===uid):rows;
   return route.fulfill({status:200,headers,json:result});
  }
  if(url.pathname==="/rest/v1/contractor_reviews"){
   if(url.searchParams.get("contractor_id")==="eq."+ids[0]){
    reviewErrors++;
    return route.fulfill({status:503,headers,json:{message:"Synthetic reviews outage"}});
   }
   return route.fulfill({status:200,headers,json:[]});
  }
  return route.fulfill({status:200,headers,json:[]});
 });
 await page.goto(app.origin+"/izvodac/"+ids[0]);
 await expect(page.getByRole("heading",{name:names[0],exact:true})).toBeVisible();
 const cta=page.getByRole("link",{name:/^Otvori obrazac za upit/});
 await expect(cta).toHaveAttribute("href","/novi-projekt?contractor="+ids[0]);
 await expect(page.getByText("Recenzije trenutačno nisu dostupne",{exact:true})).toBeVisible({timeout:20000});
 assert.ok(reviewErrors>0,"synthetic 503 was exercised");
 await page.getByRole("link",{name:/Svi izvođači/}).click();
 await page.getByRole("link",{name:names[1],exact:true}).click();
 await expect(page.getByRole("heading",{name:names[1],exact:true})).toBeVisible();
 await expect(page.getByRole("heading",{name:names[0],exact:true})).toHaveCount(0);
 await expect(cta).toHaveAttribute("href","/novi-projekt?contractor="+ids[1]);
 await expect(page.getByText("Još nema recenzija",{exact:true})).toBeVisible();
 console.log("PASS: public mobile 503 keeps profile and CTA; next profile has independent identity and successful empty reviews.");
}finally{await browser.close();}
