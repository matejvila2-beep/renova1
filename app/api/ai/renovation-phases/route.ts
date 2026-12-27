import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {buildRenovationPhases,readPhaseInputs,readPhasePriority} from "@/lib/renova-renovation-phases";

export const runtime="nodejs";
const sandbox="https://llpmfoudzefuxzowfaps.supabase.co";
function fail(error:string,status:number){
 return NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const key=process.env.AI_GATEWAY_API_KEY;
 const model=process.env.RENOVA_PHASE_AI_MODEL;
 const tester=process.env.RENOVA_PHASE_AI_TEST_USER_ID;
 if(process.env.VERCEL_ENV==="production"||process.env.RENOVA_PHASE_AI_PREVIEW!=="true"||url!==sandbox||!anon||!service||!key||!model||!tester){
  return fail("AI je trenutačno nedostupan. Osnovni prijedlog faza i dalje radi.",503);
 }
 const token=request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
 if(!token)return fail("Prijavi se za AI provjeru.",401);
 try{
  const userDb=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
  const {data:{user},error:authError}=await userDb.auth.getUser(token);
  if(authError||!user)return fail("Prijavi se ponovno.",401);
  if(user.id!==tester)return fail("AI proba nije omogućena za ovaj račun.",403);
  const {data:profile,error:roleError}=await userDb.from("profiles").select("role").eq("id",user.id).maybeSingle();
  if(roleError||profile?.role!=="client")return fail("AI proba je dostupna samo odobrenom klijentskom računu.",403);
  if(!request.body)return fail("Odaberi vrstu prostora i radove.",400);
  const reader=request.body.getReader();
  const decoder=new TextDecoder();
  let bytes=0,text="";
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>2048){await reader.cancel();return fail("Zahtjev je prevelik.",413);}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
  let input;
  try {input=readPhaseInputs(JSON.parse(text));}catch {return fail("Odaberi vrstu prostora i radove.",400);}
  if(!input)return fail("Odaberi vrstu prostora i radove.",400);
  const options=buildRenovationPhases(input).filter(x=>x.key!=="prep"&&x.key!=="finish").map(x=>({id:x.key,title:x.title}));
  if(!options.length)return fail("Najprije označi radove.",400);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:reserved,error:quotaError}=await admin.rpc("reserve_renova_phase_preview",{p_user_id:user.id});
  if(quotaError)return fail("AI proba nije konfigurirana. Osnovni prijedlog i dalje radi.",503);
  if(reserved!==true)return fail("Dnevna AI proba je potrošena. Osnovni prijedlog i dalje radi.",429);
  // Only public catalog text and enums are sent. Account IDs, descriptions, addresses,
  // photos, contacts and budgets do not go to the gateway.
  const result=await fetch("https://ai-gateway.vercel.sh/v1/chat/completions",{
   method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({model,max_tokens:90,response_format:{type:"json_object"},messages:[
    {role:"system",content:'Izaberi točno jedan postojeći id provjere koju vlasnik prvo treba dogovoriti s izvođačem za odabrane radove. Prije radova prioritet su ovisnosti koje se kasnije ne vide. Vrati samo JSON objekt {"priority":"točan id iz options"}. Bez dodavanja radova, rokova, cijena ili tehničkih uputa.'},
    {role:"user",content:JSON.stringify({room:input.room,scope:input.scope,options})},
   ]}),signal:AbortSignal.timeout(7000),cache:"no-store",
  });
  if(!result.ok)return fail("AI provjera nije dostupna. Osnovni prijedlog i dalje radi.",502);
  const raw=(await result.json())?.choices?.[0]?.message?.content;
  if(typeof raw!=="string"||raw.length>512)return fail("AI nije vratio valjan prijedlog.",502);
  const step=readPhasePriority(JSON.parse(raw),input);
  if(!step)return fail("AI nije vratio provjeru iz odabranih radova.",502);
  return NextResponse.json({priority:step.key},{headers:{"Cache-Control":"no-store"}});
 }catch{return fail("AI provjera nije dostupna. Osnovni prijedlog i dalje radi.",502);}
}
