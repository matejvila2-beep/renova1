import {NextResponse} from "next/server";
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/ssr";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
type Status="unavailable"|"guest"|"locked"|"ready";
type Access={status:Exclude<Status,"ready">}|{status:"ready";origin:string;mode:"loopback"|"gateway";db:ReturnType<typeof createServerClient>};
const json=(status:Status|"invalid",http=200)=>NextResponse.json({status},{status:http,headers});
function testConfig(request:Request){
 const env=process.env;
 if(env.RENOVA_CLIENT_AI_PLAN_TEST_READY!=="true"||env.VERCEL_ENV==="production")return null;
 const app=env.RENOVA_CLIENT_AI_PLAN_TEST_ORIGIN;
 const database=env.RENOVA_CLIENT_AI_PLAN_TEST_DATABASE_URL;
 const key=env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
 if(!app||!database||!key||env.NEXT_PUBLIC_SUPABASE_URL!==database)return null;
 try{
  const processUrl=new URL(request.url),db=new URL(database),origin=new URL(app);
  if(db.origin!==database||origin.origin!==app||db.hostname==="dgmviopnzgqdwrukkbmm.supabase.co")return null;
  if(env.VERCEL_ENV==="development"&&env.RENOVA_CLIENT_AI_PLAN_FIXTURE==="true"&&origin.protocol==="http:"&&origin.hostname==="127.0.0.1"&&
     processUrl.protocol==="http:"&&["127.0.0.1","localhost"].includes(processUrl.hostname)&&processUrl.port===origin.port&&
     db.protocol==="http:"&&db.hostname==="127.0.0.1")return {database,key,origin:app,mode:"loopback" as const};

  if(env.VERCEL_ENV==="preview"&&env.RENOVA_CLIENT_AI_PLAN_GATEWAY_READY==="true"&&env.AI_GATEWAY_API_KEY?.trim()&&
     processUrl.origin===app&&processUrl.protocol==="https:"&&processUrl.hostname.endsWith(".vercel.app")&&
     processUrl.hostname!=="renova-platform-eta.vercel.app"&&db.protocol==="https:"&&db.hostname.endsWith(".supabase.co"))
    return {database,key,origin:app,mode:"gateway" as const};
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
  const allowed=await db.rpc("has_client_ai_plan_premium",{p_livemode:false});
  if(allowed.error||typeof allowed.data!=="boolean")return {status:"unavailable"};
  return allowed.data?{status:"ready",origin:config.origin,mode:config.mode,db}:{status:"locked"};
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
 try{
  if(raw&&typeof raw==="object"&&Object.hasOwn(raw,"exterior")){
   // Exterior planner is limited to the disposable fixture until a real quota is approved.
   if(access.mode!=="loopback")return json("unavailable",503);
   const {parseExteriorPlan,exteriorContext,validateExteriorAdvice}=await import("@/lib/client-ai-exterior.server");
   const exterior=parseExteriorPlan(raw);
   if(!exterior)return json("invalid",400);
   const {choosePlanningAdvice}=await import("@/lib/client-ai-gateway.server");
   const planning=validateExteriorAdvice(await choosePlanningAdvice(exteriorContext(exterior),"loopback"),exterior);
   return planning?NextResponse.json({status:"ready",estimate:{phases:[]},planning,mode:"fixture"},{headers}):json("unavailable",503);
  }
  const {parseClientPlan}=await import("@/lib/client-ai-plan.server");
  const input=parseClientPlan(raw);
  if(!input)return json("invalid",400);
  const {buildPremiumEstimate,PREMIUM_ITEMS}=await import("@/lib/client-ai-cost.server");
  const {data,error}=await access.db.from("price_benchmarks")
    .select("item_name,region,unit,scope,source_url,observed_on,valid_until,price_min_eur,price_max_eur,price_is_floor")
    .eq("is_active",true).eq("region","Osijek").eq("unit","m²").in("item_name",[...PREMIUM_ITEMS])
    .order("observed_on",{ascending:false}).order("id",{ascending:true}).limit(75);
  if(error||!Array.isArray(data))return json("unavailable",503);
  const estimate=buildPremiumEstimate({preset:input.preset,areaM2:input.areaM2,format:"json"},data,new Date().toISOString().slice(0,10));
  const {planWithGateway}=await import("@/lib/client-ai-gateway.server");
  const planning=await planWithGateway(input,access.mode);
  if(!planning)return json("unavailable",503);
  return NextResponse.json({status:"ready",estimate,planning,mode:access.mode==="loopback"?"fixture":"gateway"},{headers});
 }catch{return json("unavailable",503);}
}
