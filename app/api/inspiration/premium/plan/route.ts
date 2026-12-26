import {NextResponse} from "next/server";
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/ssr";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
type Status="unavailable"|"guest"|"locked"|"ready";
type Access={status:Exclude<Status,"ready">}|{status:"ready";origin:string};
const json=(status:Status|"invalid",http=200)=>NextResponse.json({status},{status:http,headers});
function testConfig(request:Request){
 const env=process.env;
 if(env.RENOVA_INSPIRATION_PLAN_TEST_READY!=="true"||env.VERCEL_ENV==="production")return null;
 const app=env.RENOVA_INSPIRATION_PLAN_TEST_ORIGIN;
 const database=env.RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL;
 const key=env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
 if(!app||!database||!key||env.NEXT_PUBLIC_SUPABASE_URL!==database)return null;
 try{
  const processUrl=new URL(request.url),db=new URL(database),origin=new URL(app);
  if(db.origin!==database||origin.origin!==app||db.hostname==="dgmviopnzgqdwrukkbmm.supabase.co")return null;
  if(env.VERCEL_ENV==="development"&&origin.protocol==="http:"&&origin.hostname==="127.0.0.1"&&
     processUrl.protocol==="http:"&&["127.0.0.1","localhost"].includes(processUrl.hostname)&&processUrl.port===origin.port&&
     db.protocol==="http:"&&db.hostname==="127.0.0.1")return {database,key,origin:app};
  if(env.VERCEL_ENV==="preview"&&processUrl.origin===app&&processUrl.protocol==="https:"&&
     processUrl.hostname.endsWith(".vercel.app")&&processUrl.hostname!=="renova-platform-eta.vercel.app"&&
     db.protocol==="https:"&&db.hostname.endsWith(".supabase.co"))return {database,key,origin:app};
 }catch{return null;}
 return null;
}
async function authorize(request:Request):Promise<Access>{
 const config=testConfig(request);
 if(!config)return {status:"unavailable"};
 try{
  const jar=await cookies();
  const db=createServerClient(config.database,config.key,{
   cookies:{getAll:()=>jar.getAll(),setAll:values=>values.forEach(({name,value,options})=>jar.set(name,value,options))}
  });
  const result=await db.auth.getUser();
  if(result.error&&result.error.name!=="AuthSessionMissingError"&&result.error.status!==401)return {status:"unavailable"};
  if(!result.data.user)return {status:"guest"};
  const allowed=await db.rpc("has_inspiration_plan_premium",{p_livemode:false});
  if(allowed.error||typeof allowed.data!=="boolean")return {status:"unavailable"};
  return allowed.data?{status:"ready",origin:config.origin}:{status:"locked"};
 }catch{return {status:"unavailable"};}
}
export async function GET(request:Request){return json((await authorize(request)).status);}
async function smallJson(request:Request){
 const max=512;
 const length=request.headers.get("content-length");
 if((length!==null&&(!/^\d+$/.test(length)||Number(length)>max))||
    request.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase()!=="application/json"||!request.body)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
 let text="",bytes=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.length;
   if(bytes>max){await reader.cancel();return null;}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode()) as unknown;
 }catch{return null;}finally{reader.releaseLock();}
}
export async function POST(request:Request){
 const access=await authorize(request);
 if(access.status!=="ready")return json(access.status,access.status==="guest"?401:access.status==="locked"?403:503);
 if(request.headers.get("origin")!==access.origin)return json("locked",403);
 const raw=await smallJson(request);
 if(!raw)return json("invalid",400);
 try{
  const {parseInspirationPlan,buildInspirationPlan}=await import("@/lib/inspiration-plan.server");
  const input=parseInspirationPlan(raw);
  if(!input)return json("invalid",400);
  return NextResponse.json(buildInspirationPlan(input),{headers});
 }catch{return json("unavailable",503);}
}
