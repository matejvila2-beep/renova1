import {NextResponse} from "next/server";
import {authorizeClientPlan} from "@/lib/client-ai-access.server";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
type Status="unavailable"|"guest"|"locked"|"ready";
const json=(status:Status|"invalid",http=200)=>NextResponse.json({status},{status:http,headers});
export async function GET(request:Request){return json((await authorizeClientPlan(request)).status);}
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
 const access=await authorizeClientPlan(request);
 if(access.status!=="ready")return json(access.status,access.status==="guest"?401:access.status==="locked"?403:503);
 if(request.headers.get("origin")!==access.origin)return json("locked",403);
 const raw=await smallJson(request);
 try{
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
