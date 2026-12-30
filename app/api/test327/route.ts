import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {randomUUID} from "node:crypto";
import {getBillingPilot} from "@/lib/renova-billing-pilot";
import {planCatalog} from "@/lib/plan-catalog-data";
export const runtime="nodejs";
const opts={auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}};
const cookie="__Host-renova-test327";
const reply=(obj:unknown,status=200)=>NextResponse.json(obj,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});
export async function POST(request:NextRequest){
 const cfg=getBillingPilot(request);
 if(!cfg||request.headers.get("origin")!==cfg.origin||request.headers.get("content-type")!=="application/json"||Number(request.headers.get("content-length"))>1024)return reply({},404);
 const db=createClient(cfg.supabaseUrl,cfg.serviceKey,opts);
 const auth=createClient(cfg.supabaseUrl,cfg.publishableKey,opts);
 const rpc=async(op:string,actor:string,args:object={})=>{
   const {data,error}=await db.rpc("renovaqa327_action",{op,actor,args});
   if(error||!data)throw Error(error?.code||"RPC");
   return data;
 };
 let step="request";
 try{
  const body=await request.json();
  if(body.op==="login"){
   if(typeof body.code!=="string"||!/^[a-f0-9]{32}$/.test(body.code))return reply({},403);
   const id=randomUUID();
   await rpc("login",id,{token:body.code});
   step="auth";
   const email="qa-"+id+"@renova.invalid", password=randomUUID()+randomUUID();
   const created=await db.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{isolated_qa:"run327"}});
   if(created.error||!created.data.user)throw Error("CREATE");
   const u=created.data.user;
   const {data,error}=await auth.auth.signInWithPassword({email,password});
   if(error||!data.session||data.user.id!==u.id)throw Error("LOGIN");
   await rpc("map",id,{uid:u.id});
   const res=reply(await rpc("status",u.id));
   res.cookies.set(cookie,data.session.access_token,{path:"/",httpOnly:true,secure:true,sameSite:"lax",maxAge:3000});
   return res;
  }
  const token=request.cookies.get(cookie)?.value;
  if(!token)return reply({},401);
  const {data:{user},error}=await auth.auth.getUser(token);
  if(error||!user||user.app_metadata.isolated_qa!=="run327")return reply({},401);
  if(body.op==="status"||body.op==="pdf")return reply(await rpc(body.op,user.id));
  if(body.op==="quote"){
   if(!Number.isInteger(body.position)||body.position<1||body.position>16||![body.price,body.quantity].every(v=>typeof v==="number"&&v>0&&v<=10000))return reply({},400);
   return reply(await rpc("quote",user.id,{price:body.price,quantity:body.quantity,position:body.position}));
  }
  if(body.op!=="checkout")return reply({},400);
  step="binding";
  const b=await rpc("checkout",user.id,{key:body.priceKey});
  if(!["month","year"].includes(b.billing_interval)||!["premium","pro"].includes(b.plan)||!/^price_[A-Za-z0-9]+$/.test(b.price_id))return reply({},403);
  const role=b.plan==="premium"?"client":"contractor",amount=b.billing_interval==="year"?planCatalog[role].paid.annualCents:planCatalog[role].paid.monthlyCents;
  if(b.role!==role||b.amount_cents!==amount)throw Error("PRICE");
  const stripe=async(path:string,form?:URLSearchParams)=>{
   const r=await fetch("https://api.stripe.com/v1/"+path,{method:form?"POST":"GET",headers:{Authorization:"Bearer "+cfg.key,"Stripe-Version":"2026-12-16.endive",...(form?{"Idempotency-Key":"qa327-"+b.id,"Content-Type":"application/x-www-form-urlencoded"}:{})},body:form,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(14000)});
   const obj=await r.json();if(!r.ok||obj.livemode!==false)throw Error("STRIPE"+r.status);return obj;
  };
  step="price";
  const price=await stripe("prices/"+b.price_id);
  if(price.id!==b.price_id||!price.active||price.currency!=="eur"||price.unit_amount!==amount||price.metadata?.scope!=="renova_324_test"||price.metadata?.plan!==b.plan||price.recurring?.interval!==b.billing_interval||price.recurring?.interval_count!==1)throw Error("CATALOG");
  const form=new URLSearchParams({mode:"subscription","line_items[0][price]":b.price_id,"line_items[0][quantity]":"1",client_reference_id:b.user_id,success_url:cfg.origin+"/test327?checkout=success",cancel_url:cfg.origin+"/test327?checkout=cancel"});
  const meta={supabase_user_id:b.user_id,renova_binding_id:b.id,role,plan:b.plan,billing_interval:b.billing_interval,renova_qa_probe:"bound_test_326"};
  for(const [k,v] of Object.entries(meta)){form.set("metadata["+k+"]",String(v));form.set("subscription_data[metadata]["+k+"]",String(v));}
  step="checkout";
  const cs=b.session_id?await stripe("checkout/sessions/"+encodeURIComponent(b.session_id)):await stripe("checkout/sessions",form);
  if(!/^cs_test_[a-zA-Z0-9]+$/.test(cs.id)||cs.status!=="open"||cs.client_reference_id!==b.user_id||cs.metadata.renova_binding_id!==b.id||cs.amount_total!==amount||cs.currency!=="eur"||new URL(cs.url).origin!=="https://checkout.stripe.com")throw Error("SESSION");
  await rpc("attach",user.id,{sid:cs.id});
  return reply({url:cs.url,sandbox:true});
 }catch(e){
  const code=e instanceof Error&&/^[A-Z0-9]{3,15}$/.test(e.message)?e.message:"ERROR";
  console.warn("QA327",step,code);
  return reply({error:code==="23514"?"Dosegnut je mjesečni limit novih ponuda.":"Radnja nije dopuštena ili sesija nije dostupna."},code==="23514"?409:403);
 }
}
