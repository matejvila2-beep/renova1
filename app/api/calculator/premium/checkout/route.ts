import {NextResponse} from "next/server";
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/ssr";
import {
  calculatorBillingConfig,calculatorBillingClients,calculatorPaymentHeaders,verifiedCalculatorPrice,createCalculatorTestSession,
} from "@/lib/client-calculator-checkout.server";

export const runtime="nodejs";
const json=(status:string,http=200,fields={})=>NextResponse.json({status,...fields},{status:http,headers:calculatorPaymentHeaders});

async function authorize(request:Request){
  const config=calculatorBillingConfig(request);
  if(!config)return {status:"unavailable"} as const;
  const jar=await cookies();
  const auth=createServerClient(config.database,config.anonKey,{cookies:{getAll:()=>jar.getAll(),setAll:values=>values.forEach(({name,value,options})=>jar.set(name,value,options))}});
  const user=await auth.auth.getUser();
  if(user.error&&user.error.name!=="AuthSessionMissingError"&&user.error.status!==401)return {status:"unavailable"} as const;
  if(!user.data.user)return {status:"guest"} as const;
  const id=user.data.user.id;
  const profile=await auth.from("profiles").select("role").eq("id",id).maybeSingle();
  if(profile.error)return {status:"unavailable"} as const;
  if(profile.data?.role!=="client")return {status:"unavailable"} as const;
  const active=await auth.rpc("has_client_calculator_premium",{p_livemode:false});
  if(active.error||typeof active.data!=="boolean")return {status:"unavailable"} as const;
  return active.data?{status:"ready"} as const:{status:"eligible",config,id} as const;
}
export async function GET(request:Request){
  try{
    const auth=await authorize(request);
    if(auth.status!=="eligible")return json(auth.status);
    const {stripe}=calculatorBillingClients(auth.config);
    const amountMinor=await verifiedCalculatorPrice(stripe,auth.config);
    return json("test",200,{offer:{amountMinor,currency:"EUR",accessDays:30}});
  }catch{return json("unavailable");}
}
async function isEmptyBody(request:Request){
  const length=request.headers.get("content-length");
  if((length!==null&&length!=="0")||request.headers.has("transfer-encoding"))return false;
  if(!request.body)return true;
  const reader=request.body.getReader();
  try{
    const first=await reader.read();
    if(first.done)return true;
    await reader.cancel();
    return false;
  }catch{return false;}finally{reader.releaseLock();}
}
export async function POST(request:Request){
  try{
    const auth=await authorize(request);
    if(auth.status!=="eligible")return json(auth.status,auth.status==="guest"?401:auth.status==="ready"?409:503);
    if(request.headers.get("origin")!==auth.config.origin||!await isEmptyBody(request))return json("invalid",403);
    const {stripe,db}=calculatorBillingClients(auth.config);
    const amount=await verifiedCalculatorPrice(stripe,auth.config);
    const order=await db.rpc("reserve_client_calculator_test_order",{p_user:auth.id,p_price:auth.config.priceId,p_amount:amount});
    if(order.error||order.data?.status==="unavailable")return json("unavailable",503);
    if(order.data?.status!=="open")return json(order.data?.status==="ready"?"ready":"pending",409);
    const destination=await createCalculatorTestSession(stripe,auth.config,order.data,auth.id);
    if(!destination)return json("pending",409);
    const bound=await db.rpc("bind_client_calculator_test_session",{p_order:order.data.id,p_user:auth.id,p_session:destination.id});
    if(bound.error)return json("unavailable",503);
    return bound.data===true?json("test",200,{url:destination.url}):json("pending",409);
  }catch{return json("unavailable",503);}
}
