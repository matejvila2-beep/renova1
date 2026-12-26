import "server-only";
import {formatDraft,options,readDraftSelection,type DraftInput} from "./ai-quote";

const model="openai/gpt-4.1-mini";
const gateway="https://ai-gateway.vercel.sh/v1/chat/completions";
const fixture="http://127.0.0.1:3109/v1/chat/completions";
export type QuoteAssistantMode={origin:string;kind:"local"}|{origin:string;kind:"preview";userId:string;key:string};

export function quoteAssistantMode(host:string|null):QuoteAssistantMode|null{
 const env=process.env;
 if(env.RENOVA_PRO_AI_READY!=="true"||env.VERCEL_ENV==="production"||!host)return null;
 try{
  const origin=new URL(env.RENOVA_PRO_AI_ORIGIN||"");
  const db=new URL(env.RENOVA_PRO_AI_DB_URL||"");
  if(origin.origin!==env.RENOVA_PRO_AI_ORIGIN||origin.host!==host||db.origin!==env.RENOVA_PRO_AI_DB_URL||db.origin!==env.NEXT_PUBLIC_SUPABASE_URL)return null;
  if(env.VERCEL_ENV==="development"&&env.RENOVA_PRO_AI_TRANSPORT==="local"&&
     origin.protocol==="http:"&&["localhost","127.0.0.1"].includes(origin.hostname)&&db.protocol==="http:"&&["localhost","127.0.0.1"].includes(db.hostname)){
    return {origin:origin.origin,kind:"local"};
  }
  const key=env.RENOVA_PRO_AI_TEST_GATEWAY_KEY?.trim(),userId=env.RENOVA_PRO_AI_TEST_USER_ID;
  if(env.VERCEL_ENV==="preview"&&env.RENOVA_PRO_AI_TRANSPORT==="gateway-sandbox"&&env.RENOVA_PRO_AI_BUDGET_CONFIGURED==="true"&&
     origin.protocol==="https:"&&origin.hostname.endsWith(".vercel.app")&&origin.hostname!=="renova-platform-eta.vercel.app"&&
     db.protocol==="https:"&&db.hostname.endsWith(".supabase.co")&&db.hostname!=="dgmviopnzgqdwrukkbmm.supabase.co"&&
     key&&userId&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(userId)){
    return {origin:origin.origin,kind:"preview",userId,key};
  }
 }catch{/* Unusable config stays off. */}
 return null;
}
export async function boundedText(body:ReadableStream<Uint8Array>|null,max:number):Promise<string|null>{
 if(!body)return null;
 const r=body.getReader(),d=new TextDecoder("utf-8",{fatal:true});let total=0,out="";
 try{
  for(;;){
   const {done,value}=await r.read();
   if(done)break;
   total+=value.byteLength;
   if(total>max){await r.cancel();return null;}
   out+=d.decode(value,{stream:true});
  }
  return out+d.decode();
 }catch{return null;}
 finally{r.releaseLock();}
}
export async function suggestQuoteNote(input:DraftInput,mode:QuoteAssistantMode):Promise<string|null>{
 // Only fixed category and checkbox enums are sent. No names, quote text, quantities, prices or account identifiers.
 const payload={
  model,temperature:0,max_tokens:110,
  response_format:{type:"json_object"},
  messages:[
   {role:"system",content:"Choose the two most useful pre-acceptance questions for this trade. Return JSON only with a checks array of exactly two unique IDs from allowed. Do not write prose, quote prices, or add facts."},
   {role:"user",content:JSON.stringify({trade:input.trade,materials:input.materials,allowed:options[input.trade]})}
  ],
 };
 try{
  const headers:Record<string,string>={"Content-Type":"application/json"};
  if(mode.kind==="preview")headers.Authorization="Bearer "+mode.key;
  const r=await fetch(mode.kind==="local"?fixture:gateway,{method:"POST",headers,body:JSON.stringify(payload),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(6000)});
  if(!r.ok||!r.headers.get("content-type")?.startsWith("application/json"))return null;
  const json=await boundedText(r.body,8192);
  if(!json)return null;
  const result=JSON.parse(json)?.choices?.[0]?.message?.content;
  if(typeof result!=="string"||result.length>512)return null;
  const chosen=readDraftSelection(JSON.parse(result),input);
  return chosen?formatDraft(input,chosen):null;
 }catch{return null;}
}
