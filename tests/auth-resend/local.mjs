import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createBrowserClient } from "@supabase/ssr";

const local = new Set(["127.0.0.1","localhost"]);
const api = new URL(process.env.API_URL);
const mail = new URL(process.env.MAILPIT_URL || process.env.INBUCKET_URL || "http://127.0.0.1:54324");
const app = new URL("http://localhost:3100");
assert.ok([api,mail,app].every(u=>u.protocol==="http:" && local.has(u.hostname)), "Loopback only");
const origin = app.origin;
const email = "resend-"+randomUUID()+"@renova.invalid";
const absent = "absent-"+randomUUID()+"@renova.invalid";
const password = randomUUID()+"aB9!";
const originalNext = "/novi-projekt?grad=Osijek&prostor=Kupaonica";
const cb = new URL("/auth/callback", app);
cb.searchParams.set("next",originalNext);

function browser(){
 const jar = new Map();
 const auth = createBrowserClient(api.origin,process.env.ANON_KEY,{
   isSingleton:false, cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),
   setAll:items=>items.forEach(({name,value,options})=>options?.maxAge===0 ? jar.delete(name) : jar.set(name,value))}
 }).auth;
 return {auth,jar};
}
async function follow(url,state){
 const u=new URL(url);
 assert.equal(u.origin,origin,"Only app origin gets browser cookies");
 const response=await fetch(u,{redirect:"manual",headers:{cookie:[...state.jar].map(([k,v])=>k+"="+v).join("; ")}});
 for(const line of response.headers.getSetCookie()){
   const [pair,...attrs]=line.split(";");
   const i=pair.indexOf("=");
   const k=pair.slice(0,i);
   if(attrs.some(a=>/^\s*max-age=0\s*$/i.test(a))) state.jar.delete(k); else state.jar.set(k,pair.slice(i+1));
 }
 assert.ok([302,303,307,308].includes(response.status),"Actual app callback redirects");
 return new URL(response.headers.get("location"),app);
}
async function list(){
 const response=await fetch(new URL("/api/v1/messages",mail));
 assert.ok(response.ok,"Disposable Mailpit API available");
 return (await response.json()).messages;
}
async function link(seen){
 for(let attempt=0;attempt<25;attempt++){
   const message=(await list()).find(m=>!seen.has(m.ID)&&m.To.some(t=>t.Address===email));
   if(message){
     seen.add(message.ID);
     const response=await fetch(new URL("/api/v1/message/"+encodeURIComponent(message.ID),mail));
     assert.ok(response.ok,"Read local fixture message");
     const body=await response.json();
     const found= /href="([^"]+)"/i.exec(body.HTML ?? body.Html ?? "");
     assert.ok(found,"Template has native verification link");
     const target=new URL(found[1].replace(/&amp;|&#38;/g,"&"));
     assert.ok(local.has(target.hostname)&&target.protocol==="http:"&&target.port===api.port&&target.pathname==="/auth/v1/verify","Mail only links to disposable Auth");
     return target;
   }
   await new Promise(r=>setTimeout(r,350));
 }
 assert.fail("Mailpit did not receive confirmation for synthetic fixture");
}
async function verify(link){
 const response=await fetch(link,{redirect:"manual"});
 assert.ok([302,303,307,308].includes(response.status),"Local GoTrue verification redirects");
 const location=new URL(response.headers.get("location"),app);
 assert.equal(location.origin,origin,"Verification keeps the expected loopback site");
 return location;
}
function ok(result,label){
 assert.ok(!result.error,label+(result.error?.code?": "+result.error.code:""));
 return result.data;
}

const first=browser(), seen=new Set();
const signup=ok(await first.auth.signUp({email,password,options:{emailRedirectTo:cb.href,data:{role:"client"}}}),"Public signup via real SSR PKCE SDK");
assert.ok(signup.user&&!signup.session&&!signup.user.email_confirmed_at,"Sign-up does not bypass email verification");
const stale=await link(seen);
execFileSync("docker",["exec","supabase_db_renova-auth-resend","psql","-X","-q","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-c","update auth.users set confirmation_sent_at = now() - interval '2 days' where email = '"+email+"';"],{stdio:"pipe"});
const expired=await verify(stale);
assert.ok(!expired.searchParams.has("code"),"Expired original link cannot yield a code");
const failure=await follow(expired,first);
assert.equal(failure.pathname,"/potvrda-racuna","Enabled flag routes failed signup to resend");
assert.equal(failure.searchParams.get("next"),originalNext);
const page=await fetch(failure);
assert.equal(page.status,200);
const markup=await page.text();
assert.ok(markup.includes("Nova poveznica za potvrdu") && markup.includes('type="email"') && !markup.includes('type="password"'),"Resend asks for email, never password");
const bad=await follow(new URL("/auth/callback?next="+encodeURIComponent("//external.invalid"),app),browser());
assert.equal(bad.searchParams.get("next"),"/dashboard","External return targets discarded");
const reset=await follow(new URL("/auth/callback?next=%2Freset-lozinke",app),browser());
assert.equal(reset.pathname,"/prijava","Failed password reset does not open signup resend");

const retry=browser();
ok(await retry.auth.resend({type:"signup",email,options:{emailRedirectTo:cb.href}}),"Public signup resend from browser without original cookies");
const replacement=await link(seen);
const confirmed=await verify(replacement);
assert.ok(confirmed.pathname==="/auth/callback"&&confirmed.searchParams.has("code")&&!confirmed.hash,"Resent link returns an exchange code, not fragment tokens");
const destination=await follow(confirmed,retry);
assert.equal(destination.pathname,"/novi-projekt");
assert.equal(destination.searchParams.get("grad"),"Osijek");
assert.equal(destination.searchParams.get("prostor"),"Kupaonica");
assert.equal(destination.searchParams.get("potvrda"),"uspjeh");
const user=ok(await retry.auth.getUser(),"Callback installs valid SSR session in requesting browser").user;
assert.ok(user.email===email&&user.email_confirmed_at,"True synthetic address confirmed");
assert.equal((await follow(confirmed,browser())).pathname,"/potvrda-racuna","Code replay does not install a second session");
ok(await browser().auth.resend({type:"signup",email:absent,options:{emailRedirectTo:cb.href}}),"Unknown synthetic address is not exposed as unknown");
await new Promise(r=>setTimeout(r,900));
assert.equal((await list()).filter(m=>m.To.some(t=>t.Address===absent)).length,0,"Unknown address produces no email");
console.log("Passed local Mailpit capture, expired link, genuine resend in fresh SSR browser, valid code exchange, draft return, replay rejection and unknown address non-delivery.");
