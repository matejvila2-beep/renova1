import {createHash} from "node:crypto";
import {NextResponse} from "next/server";
import {authorizeClientPlan} from "@/lib/client-ai-access.server";
import {conceptInput,renderClientConcept,maxPhotoBytes,priceOptions,providerRequest,sanitizedJpeg} from "@/lib/client-photo-concept.server";
import {searchMaterials} from "@/lib/client-public-material-search";
import {PREMIUM_ITEMS} from "@/lib/client-ai-cost.server";
export const runtime="nodejs";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
const response=(status:string,code=200)=>NextResponse.json({status},{status:code,headers});
type PhotoAccess={status:"unavailable"|"guest"|"locked"}|{
 status:"ready";origin:string;db:Extract<Awaited<ReturnType<typeof authorizeClientPlan>>,{status:"ready"}>["db"];
 transport:{mode:"fixture"}|{mode:"sandbox";key:string;syntheticHash:string};
};
async function access(request:Request):Promise<PhotoAccess>{
 const env=process.env;
 const fixture=env.VERCEL_ENV==="development"&&env.RENOVA_CLIENT_PHOTO_FIXTURE==="true";
 const sandbox=env.VERCEL_ENV==="preview"&&env.RENOVA_CLIENT_PHOTO_SANDBOX_READY==="true"&&env.RENOVA_CLIENT_PHOTO_CAPPED_KEY_VERIFIED==="true";
 if(!fixture&&!sandbox)return {status:"unavailable"};
 const pass=await authorizeClientPlan(request,"photo");
 if(pass.status!=="ready")return pass;
 if(fixture&&pass.mode==="loopback")return {status:"ready",origin:pass.origin,db:pass.db,transport:{mode:"fixture"}};
 if(!sandbox||pass.mode!=="gateway")return {status:"unavailable"};
 const key=env.RENOVA_CLIENT_PHOTO_SANDBOX_GATEWAY_KEY?.trim(),actor=env.RENOVA_CLIENT_PHOTO_SANDBOX_USER_ID?.trim(),syntheticHash=env.RENOVA_CLIENT_PHOTO_SANDBOX_IMAGE_SHA256?.trim();
 if(!key||key===env.AI_GATEWAY_API_KEY?.trim()||!actor||!/^[a-f0-9-]{36}$/i.test(actor)||!syntheticHash||!/^[a-f0-9]{64}$/.test(syntheticHash))
  return {status:"unavailable"};
 if(pass.userId!==actor)return {status:"locked"};
 return {status:"ready",origin:pass.origin,db:pass.db,transport:{mode:"sandbox",key,syntheticHash}};
}
export async function GET(request:Request){
 const allowed=await access(request);
 return allowed.status==="ready"?NextResponse.json({status:"ready",mode:allowed.transport.mode},{headers}):response(allowed.status);
}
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
 if(request.headers.get("origin")!==allowed.origin)return response("locked",403);
 const form=await boundedMultipart(request);
 if(!form)return response("invalid",400);
 const input=conceptInput(form),file=form.get("image");
 if(!input||!(file instanceof File)||file.size>maxPhotoBytes)return response("invalid",400);
 try{
  const jpeg=await sanitizedJpeg(Buffer.from(await file.arrayBuffer()),file.type);
  if(!jpeg)return response("invalid",400);
  if(allowed.transport.mode==="sandbox"&&createHash("sha256").update(jpeg).digest("hex")!==allowed.transport.syntheticHash)return response("synthetic_photo_required",400);
  const {data,error}=await allowed.db.from("price_benchmarks")
    .select("item_name,region,unit,scope,source_url,observed_on,valid_until,price_min_eur,price_max_eur,price_is_floor")
    .eq("is_active",true).eq("region","Osijek").eq("unit","m²").in("item_name",[...PREMIUM_ITEMS])
    .order("observed_on",{ascending:false}).order("id",{ascending:true}).limit(75);
  if(error||!Array.isArray(data))return response("unavailable",503);
  const today=new Date().toISOString().slice(0,10);
  const options=priceOptions(input,data,today);
  if(allowed.transport.mode==="sandbox"){
   // Consume before calling the external provider; no refund/retry can create a second billable attempt.
   const quota=await allowed.db.rpc("reserve_client_photo_test_attempt");
   if(quota.error||typeof quota.data!=="boolean")return response("unavailable",503);
   if(!quota.data)return response("test_quota",429);
  }
  // Both provider calls must follow the one-attempt reservation. Search takes only fixed public product data.
  const key=allowed.transport.mode==="sandbox"&&process.env.RENOVA_CLIENT_PHOTO_WEB_SEARCH_READY==="true"?allowed.transport.key:null;
  const [image,materials]=await Promise.all([
   renderClientConcept(providerRequest(jpeg,input,allowed.transport.mode),allowed.transport),
   key?searchMaterials(key,today):Promise.resolve([]),
  ]);
  return NextResponse.json({status:"ready",mode:allowed.transport.mode,options,
   image:image?"data:image/jpeg;base64,"+image.toString("base64"):null,
   materials,webLookup:key?(materials.length?"results":"no_results"):"off"},{headers});
 }catch{return response("unavailable",503);}
}
