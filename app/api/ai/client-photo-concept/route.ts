import {NextResponse} from "next/server";
import {authorizeClientPlan} from "@/lib/client-ai-access.server";
import {conceptInput,fixtureImage,maxPhotoBytes,priceOptions,providerRequest,sanitizedJpeg} from "@/lib/client-photo-concept.server";
import {PREMIUM_ITEMS} from "@/lib/client-ai-cost.server";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
const response=(status:string,code=200)=>NextResponse.json({status},{status:code,headers});
async function access(request:Request){
 if(process.env.RENOVA_CLIENT_PHOTO_FIXTURE!=="true"||process.env.VERCEL_ENV!=="development")return {status:"unavailable" as const};
 const pass=await authorizeClientPlan(request);
 return pass.status==="ready"&&pass.mode!=="loopback"?{status:"unavailable" as const}:pass;
}
export async function GET(request:Request){return response((await access(request)).status);}
async function boundedMultipart(request:Request){
 const limit=maxPhotoBytes+8192,length=request.headers.get("content-length"),mime=request.headers.get("content-type");
 if((length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))||
    !mime||mime.length>180||!/^multipart\/form-data;\s*boundary=/i.test(mime)||!request.body)return null;
 const reader=request.body.getReader(),parts:Uint8Array[]=[];let total=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;
   if(total>limit){await reader.cancel();return null;}parts.push(value);}
  return await new Response(new Uint8Array(Buffer.concat(parts)),{headers:{"Content-Type":mime}}).formData();
 }catch{return null;}finally{reader.releaseLock();}
}
export async function POST(request:Request){
 const allowed=await access(request);
 if(allowed.status!=="ready")return response(allowed.status,allowed.status==="guest"?401:allowed.status==="locked"?403:503);
 if(allowed.mode!=="loopback"||request.headers.get("origin")!==allowed.origin)return response("locked",403);
 const form=await boundedMultipart(request);
 if(!form)return response("invalid",400);
 const input=conceptInput(form),file=form.get("image");
 if(!input||!(file instanceof File)||file.size>maxPhotoBytes)return response("invalid",400);
 try{
  const jpeg=await sanitizedJpeg(Buffer.from(await file.arrayBuffer()),file.type);
  if(!jpeg)return response("invalid",400);
  const {data,error}=await allowed.db.from("price_benchmarks")
    .select("item_name,region,unit,scope,source_url,observed_on,valid_until,price_min_eur,price_max_eur,price_is_floor")
    .eq("is_active",true).eq("region","Osijek").eq("unit","m²").in("item_name",[...PREMIUM_ITEMS])
    .order("observed_on",{ascending:false}).order("id",{ascending:true}).limit(75);
  if(error||!Array.isArray(data))return response("unavailable",503);
  const options=priceOptions(input,data,new Date().toISOString().slice(0,10));
  const image=await fixtureImage(providerRequest(jpeg,input));
  if(!image)return response("unavailable",503);
  return NextResponse.json({status:"ready",mode:"fixture",options,image:"data:image/jpeg;base64,"+image.toString("base64")},{headers});
 }catch{return response("unavailable",503);}
}
