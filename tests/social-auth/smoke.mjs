import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {socialNext,socialRoleDestination} from "../../lib/social-auth-routing.ts";

const draft="/novi-projekt?room=Kuhinja&city=Osijek&scope=elementi&surface=18.5";
assert.equal(socialNext(draft),draft);
for(const value of ["https://evil.invalid","//evil.invalid","/\\evil.invalid","/auth/social/callback","/%2fevil","/bad","/\t/evil","/dashboard?"+ "z".repeat(1500)]) assert.equal(socialNext(value),"/dashboard");
assert.equal(socialRoleDestination("client",draft),draft);
assert.equal(socialRoleDestination("contractor","/izvodac-profil"),"/izvodac-profil");
assert.equal(socialRoleDestination("contractor",draft),null);
assert.equal(socialRoleDestination("admin","/dashboard"),null);

let external={google:true,facebook:true};
const auth=createServer((req,res)=>{
 if(req.url==="/auth/v1/settings"){
  res.writeHead(200,{"content-type":"application/json"});
  return res.end(JSON.stringify({external}));
 }
 res.writeHead(404);
 res.end();
});
await new Promise(r=>auth.listen(54373,"127.0.0.1",r));
const app="http://127.0.0.1:3013",service="http://127.0.0.1:54373";
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","3013"],{
 env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:service,NEXT_PUBLIC_SUPABASE_ANON_KEY:"local-placeholder",RENOVA_SOCIAL_ORIGIN:app,RENOVA_GOOGLE_OAUTH_ENABLED:"true",RENOVA_FACEBOOK_OAUTH_ENABLED:"true"},
 stdio:["ignore","ignore","inherit"]
});
const manual={redirect:"manual"};
try{
 let health;
 for(let i=0;i<60&&!health?.ok;i++){
  try{health=await fetch(app+"/api/auth/social-providers");}catch{}
  if(!health?.ok)await new Promise(r=>setTimeout(r,500));
 }
 assert.ok(health?.ok,"Local app started");
 assert.deepEqual((await health.json()).providers,["google","facebook"]);
 for(const name of ["google","facebook"]){
  const res=await fetch(app+"/auth/social/start?provider="+name+"&next="+encodeURIComponent(draft),manual);
  assert.equal(res.status,307);
  const target=new URL(res.headers.get("location"));
  assert.equal(target.origin,service);
  assert.equal(target.pathname,"/auth/v1/authorize");
  assert.equal(target.searchParams.get("provider"),name);
  assert.equal(target.searchParams.get("redirect_to"),app+"/auth/social/callback");
  assert.equal(target.searchParams.get("code_challenge_method")?.toLowerCase(),"s256");
  assert.ok(target.searchParams.get("code_challenge"));
  assert.ok(!target.href.includes("Osijek"),"Draft must not be sent in the provider redirect");
  const cookies=res.headers.getSetCookie().join(";");
  assert.match(cookies,/renova_social_attempt=/);
  assert.match(cookies,/HttpOnly/i);
  assert.match(cookies,/code-verifier/);
 }
 external={google:true,facebook:false};
 assert.deepEqual((await (await fetch(app+"/api/auth/social-providers")).json()).providers,["google"]);
 const blocked=await fetch(app+"/auth/social/start?provider=facebook&next="+encodeURIComponent(draft),manual);
 const back=new URL(blocked.headers.get("location"));
 assert.equal(back.origin,app);
 assert.equal(back.pathname,"/prijava");
 assert.equal(back.searchParams.get("next"),draft);
 const invalid=await fetch(app+"/auth/social/callback?code=not-a-real-code",manual);
 assert.equal(new URL(invalid.headers.get("location")).pathname,"/prijava");
 assert.equal(new URL(invalid.headers.get("location")).searchParams.get("greska"),"drustvena-prijava");
 console.log("PASS OAuth start routes, PKCE verifier cookies, verified availability shape, non-disclosure of draft, and blocked/no-state callbacks (isolated mock settings; no real providers).");
}finally{
 child.kill();
 auth.close();
}
