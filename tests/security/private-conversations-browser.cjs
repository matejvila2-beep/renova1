const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.APP_URL||"http://127.0.0.1:3167";
const api="https://fake-renova.supabase.co";
assert.equal(new URL(base).hostname,"127.0.0.1");
const ids={owner:"11111111-1111-4111-8111-111111111111",a:"22222222-2222-4222-8222-222222222222",b:"33333333-3333-4333-8333-333333333333",outside:"44444444-4444-4444-8444-444444444444",project:"55555555-5555-4555-8555-555555555555"};
const {owner,a,b,outside,project}=ids;
const b64=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url");
const t=Math.floor(Date.now()/1000);
const cookie=id=> "base64-"+b64({access_token:b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:id,exp:t+3600})+".eHl6",refresh_token:"fixture-only",expires_at:t+3600,expires_in:3600,token_type:"bearer",user:{id}});
const row={id:project,client_id:owner,title:"Sintetička renovacija",property_type:"Kupaonica",city:"Osijek",area_m2:7,budget_eur:1200,status:"open",progress_percent:0,description:"Synthetic test only."};
const messages=[
 {id:"a1",project_id:project,sender_id:a,recipient_id:owner,body:"Private A marker",created_at:"2026-12-30T01:00:00Z"},
 {id:"b1",project_id:project,sender_id:b,recipient_id:owner,body:"Private B marker",created_at:"2026-12-30T01:01:00Z"},
 {id:"legacy",project_id:project,sender_id:owner,recipient_id:null,body:"Legacy must never render",created_at:"2026-12-30T00:00:00Z"},
];
const writes=[],pairQueries=[];
const path="/projekt/"+project;
const cors={"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"*"};
const fixtureWrite=(body,actor)=>{
 assert.equal(body.project_id,project);assert.equal(body.sender_id,actor);
 assert.ok(body.recipient_id===owner&&[a,b].includes(actor)||actor===owner&&[a,b].includes(body.recipient_id));
 writes.push(body);messages.push({...body,id:"sent-"+writes.length,created_at:new Date().toISOString()});
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CONSENT_CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
 async function session(actor,width=390){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  await context.addCookies([{name:"sb-fake-renova-auth-token",value:cookie(actor),url:base}]);
  await context.route("**/*",route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===base)return route.continue();
   if(u.origin!==api)return route.abort();
   if(req.method()==="OPTIONS")return route.fulfill({status:200,headers:cors});
   const resource=u.pathname.split("/").pop();
   if(resource==="project_messages"&&req.method()==="POST"){fixtureWrite(req.postDataJSON(),actor);return route.fulfill({status:201,headers:cors});}
   if(req.method()!=="GET")return route.fulfill({status:400,json:{message:"Fixture blocks non-message writes"},headers:cors});
   const role=actor===owner?"client":"contractor";
   let data=[];
   switch(resource){
    case "user":data={id:actor,role:"authenticated",aud:"authenticated",user_metadata:{}};break;
    case "profiles":data={id:actor,role,full_name:"Synthetic"};break;
    case "projects":data=[row];break;
    case "contractor_profiles":data=[{user_id:a,company_name:"Izvođač A",services:[],service_areas:[]},{user_id:b,company_name:"Izvođač B",services:[],service_areas:[]}];break;
    case "project_members":
     if(u.searchParams.has("member_role"))data=actor===owner?[{user_id:a},{user_id:b}]:[];
     else data=[a,b].includes(actor)?[{user_id:actor,member_role:"contractor"}]:[];
     break;
    case "project_messages":{
     const pair=u.searchParams.get("or");
     if(pair){pairQueries.push({actor,pair});assert.ok(pair.includes(actor),"Query must include actor");assert.ok(pair.includes("recipient_id.eq."),"Query must bind recipient");}
     // Deliberately return an overbroad response to the project route. Its
     // client-side exact-pair filter must discard unrelated/legacy rows.
     data=pair?messages:messages.filter(m=>m.recipient_id===actor);
     break;
    }
   }
   return route.fulfill({json:data,headers:cors});
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);
  await page.goto(base+path+"#razgovor");
  await page.getByRole("region",{name:"Razgovor",exact:true}).waitFor();
  return {page,context};
 }
 const region=page=>page.getByRole("region",{name:"Razgovor",exact:true});
 const visible=async(page,body)=>region(page).getByText(body,{exact:true}).waitFor();
 const absent=async(page,body)=>assert.equal(await region(page).getByText(body,{exact:true}).count(),0,body);
 const send=async(page,body)=>{
  await region(page).getByLabel("Poruka",{exact:true}).fill(body);
  await region(page).getByRole("button",{name:"Pošalji poruku",exact:true}).click();
  await visible(page,body);
 };
 try{
  const c=await session(owner);
  const picker=region(c.page).getByLabel("Razgovor s izvođačem");
  await picker.waitFor();assert.equal(await picker.inputValue(),"");
  assert.equal(await region(c.page).getByLabel("Poruka",{exact:true}).count(),0);
  await picker.selectOption(a);
  await visible(c.page,"Private A marker");
  await absent(c.page,"Private B marker");await absent(c.page,"Legacy must never render");
  await region(c.page).getByLabel("Poruka",{exact:true}).fill("Draft A only");
  await picker.selectOption(b);
  await visible(c.page,"Private B marker");
  assert.equal(await region(c.page).getByLabel("Poruka",{exact:true}).inputValue(),"");
  await absent(c.page,"Private A marker");
  await send(c.page,"Owner to B");
  await picker.selectOption(a);
  await visible(c.page,"Private A marker");
  assert.equal(await region(c.page).getByLabel("Poruka",{exact:true}).inputValue(),"Draft A only");
  await absent(c.page,"Owner to B");
  await send(c.page,"Owner to A");
  const wA=await session(a);
  await visible(wA.page,"Owner to A");
  await absent(wA.page,"Owner to B");
  assert.equal(await region(wA.page).getByLabel("Razgovor s izvođačem").count(),0);
  await send(wA.page,"Worker A reply");
  const wB=await session(b,1440);
  await visible(wB.page,"Owner to B");await absent(wB.page,"Worker A reply");await absent(wB.page,"Legacy must never render");
  await send(wB.page,"Worker B reply");
  const notInvited=await session(outside);
  assert.equal(await region(notInvited.page).getByLabel("Poruka",{exact:true}).count(),0);
  await absent(notInvited.page,"Private A marker");
  await c.page.goto(base+path+"?razgovor="+b+"#razgovor");
  await visible(c.page,"Worker B reply");
  await absent(c.page,"Worker A reply");
  assert.equal(await region(c.page).getByLabel("Razgovor s izvođačem").inputValue(),b);
  assert.deepEqual(writes.map(x=>[x.sender_id,x.recipient_id]),[[owner,b],[owner,a],[a,owner],[b,owner]]);
  assert.ok(pairQueries.length>=6);
  assert.ok(await c.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(await wB.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.SHOTS){await region(c.page).screenshot({path:process.env.SHOTS+"/private-owner-mobile.png"});await region(wB.page).screenshot({path:process.env.SHOTS+"/private-contractor-desktop.png"});}
  console.log("PASS Chromium: two distinct threads, explicit phone selection, separate drafts, stale/unrelated responses filtered, correct recipient on every send, no composer for outside user, deep link opens exact recipient, 390/1440 layouts.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
