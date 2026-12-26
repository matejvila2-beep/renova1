import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { buildPremiumEstimate, exportPremiumEstimate, parsePremiumInput, PREMIUM_ITEMS, type Benchmark } from "@/lib/client-calculator-premium.server";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
type Status="unavailable"|"guest"|"locked"|"ready";
type Access={status:Exclude<Status,"ready">}|{status:"ready";db:ReturnType<typeof createServerClient>};
const json=(status:Status|"invalid",http=200)=>NextResponse.json({status},{status:http,headers});
function testConfiguration(request:Request){
 const env=process.env, url=new URL(request.url);
 if(env.RENOVA_CLIENT_CALCULATOR_TEST_READY!=="true"||env.VERCEL_ENV==="production")return null;
 const app=env.RENOVA_CLIENT_CALCULATOR_TEST_ORIGIN;
 const database=env.RENOVA_CLIENT_CALCULATOR_TEST_DATABASE_URL;
 const key=env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
 if(!app||!database||!key||url.origin!==app||env.NEXT_PUBLIC_SUPABASE_URL!==database)return null;
 try{
  const db=new URL(database);
  if(db.origin!==database||db.hostname==="dgmviopnzgqdwrukkbmm.supabase.co")return null;
  if(env.VERCEL_ENV==="preview"&&url.protocol==="https:"&&url.hostname.endsWith(".vercel.app")&&url.hostname!=="renova-platform-eta.vercel.app"&&
      db.protocol==="https:"&&db.hostname.endsWith(".supabase.co"))return {database,key};
  if(env.VERCEL_ENV==="development"&&url.protocol==="http:"&&url.hostname==="127.0.0.1"&&
      db.protocol==="http:"&&db.hostname==="127.0.0.1")return {database,key};
 }catch{return null;}
 return null;
}
async function authorize(request:Request):Promise<Access>{
 const config=testConfiguration(request);
 if(!config)return {status:"unavailable"};
 try{
  const jar=await cookies();
  const db=createServerClient(config.database,config.key,{
   cookies:{getAll:()=>jar.getAll(),setAll:values=>values.forEach(({name,value,options})=>jar.set(name,value,options))}
  });
  const {data:{user},error}=await db.auth.getUser();
  if(error&&error.name!=="AuthSessionMissingError"&&error.status!==401)return {status:"unavailable"};
  if(!user)return {status:"guest"};
  const allowed=await db.rpc("has_client_calculator_premium",{p_livemode:false});
  if(allowed.error||typeof allowed.data!=="boolean")return {status:"unavailable"};
  return allowed.data?{status:"ready",db}:{status:"locked"};
 }catch{return {status:"unavailable"};}
}
export async function GET(request:Request){
 const access=await authorize(request);
 return json(access.status);
}
async function smallJson(request:Request):Promise<unknown>{
 const size=Number(request.headers.get("content-length")||0);
 if(size>2048||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")||!request.body)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder();
 let text="",bytes=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>2048){await reader.cancel();return null;}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}
export async function POST(request:Request){
 const access=await authorize(request);
 if(access.status!=="ready")return json(access.status,access.status==="guest"?401:access.status==="locked"?403:503);
 if(request.headers.get("origin")!==new URL(request.url).origin)return json("locked",403);
 const input=parsePremiumInput(await smallJson(request));
 if(!input)return json("invalid",400);
 try{
  const day=new Date().toISOString().slice(0,10);
  const {data,error}=await access.db.from("price_benchmarks")
    .select("item_name,region,unit,scope,source_url,observed_on,valid_until,price_min_eur,price_max_eur,price_is_floor")
    .eq("is_active",true).eq("region","Osijek").eq("unit","m²").in("item_name",[...PREMIUM_ITEMS])
    .lte("observed_on",day).or("valid_until.is.null,valid_until.gte."+day).order("observed_on",{ascending:false}).limit(75);
  if(error||!Array.isArray(data))return json("unavailable",503);
  const report=buildPremiumEstimate(input,data as Benchmark[],day);
  if(input.format==="csv")return new Response(exportPremiumEstimate(report),{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="renova-napredni-troskovnik.csv"'}});
  return NextResponse.json(report,{headers});
 }catch{return json("unavailable",503);}
}
