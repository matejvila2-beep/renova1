import {createHmac,timingSafeEqual} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {NextResponse} from "next/server";
import {readBoundedPreviewBytes} from "@/lib/bounded-preview-bytes";
export const runtime="nodejs";
const result=(status:number)=>NextResponse.json({accepted:status===200},{status,headers:{"Cache-Control":"no-store"}});
function verified(body:Uint8Array,signature:string,secret:string,now:number) {
 const parts=signature.split(",");
 const timestamps=parts.filter(s=>/^t=\d+$/.test(s));
 if(timestamps.length!==1)return false;
 const timestamp=Number(timestamps[0].slice(2));
 if(!Number.isSafeInteger(timestamp)||Math.abs(now-timestamp)>300)return false;
 const expected=createHmac("sha256",secret).update(timestamp+".").update(body).digest();
 return parts.filter(s=>/^v1=[a-f0-9]{64}$/i.test(s)).some(s=>timingSafeEqual(expected,Buffer.from(s.slice(3),"hex")));
}
export async function POST(request:Request) {
 const origin=process.env.RENOVA_PREMIUM_BILLING_TEST_ORIGIN;
 const secret=process.env.RENOVA_PREMIUM_STRIPE_TEST_SECRET;
 const hook=process.env.RENOVA_PREMIUM_STRIPE_TEST_WEBHOOK;
 const price=process.env.RENOVA_PREMIUM_STRIPE_TEST_PRICE;
 const db=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const service=process.env.RENOVA_PREMIUM_TEST_SERVICE_ROLE;
 if(process.env.VERCEL_ENV!=="preview"||process.env.RENOVA_PREMIUM_BILLING_TEST_READY!=="true"||
    !origin||origin!==new URL(request.url).origin||!origin.startsWith("https://renova-platform-")||!origin.endsWith(".vercel.app")||
    !secret||!/^sk_test_/.test(secret)||!hook?.startsWith("whsec_")||!price||!/^price_[A-Za-z0-9]+$/.test(price)||
    db!=="https://llpmfoudzefuxzowfaps.supabase.co"||!service)return result(503);
 try{
  const body=await readBoundedPreviewBytes(request,262144);
  if(!body.ok)return result(body.status);
  if(!verified(body.bytes,request.headers.get("stripe-signature")||"",hook,Math.floor(Date.now()/1000)))return result(400);
  let event;
  try{event=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(body.bytes));}
  catch{return result(400);}
  if(event?.livemode!==false)return result(400);
  if(!["checkout.session.completed","checkout.session.async_payment_succeeded","charge.refunded","charge.dispute.created"].includes(event.type))return result(200);
  const stripeGet=async(path:string)=>{
   const response=await fetch("https://api.stripe.com/v1/"+path,{cache:"no-store",
    headers:{Authorization:"Bearer "+secret,"Stripe-Version":"2026-12-16.endive"},signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new Error("Stripe read failed");
   return response.json();
  };
  if((await stripeGet("account"))?.id!=="acct_1UqxhZ0FKLUg3TJA")return result(503);
  const object=event.data?.object;
  let id=object?.id;
  let expectedIntent="";
  if(event.type.startsWith("checkout.")){
   if(object?.metadata?.renova_product!=="client_premium_sandbox")return result(200);
  }else{
   if(typeof object?.payment_intent!=="string"||!/^pi_[A-Za-z0-9]+$/.test(object.payment_intent))return result(200);
   expectedIntent=object.payment_intent;
   const sessions=await stripeGet("checkout/sessions?"+new URLSearchParams({payment_intent:expectedIntent,limit:"3"}));
   if(!Array.isArray(sessions?.data))return result(502);
   const relevant=sessions.data.filter((s:{metadata?:{renova_product?:string}})=>s?.metadata?.renova_product==="client_premium_sandbox");
   if(relevant.length===0)return result(200);
   if(relevant.length!==1||sessions.has_more!==false)return result(409);
   id=relevant[0].id;
  }
  if(typeof id!=="string"||!/^cs_test_[A-Za-z0-9]{10,180}$/.test(id))return result(400);
  const path="checkout/sessions/"+encodeURIComponent(id);
  const [session,lines]=await Promise.all([stripeGet(path+"?"+new URLSearchParams({"expand[]":"payment_intent.latest_charge"})),stripeGet(path+"/line_items?limit=2")]);
  const user=session?.client_reference_id;
  if(session?.id!==id||session.livemode!==false||session.mode!=="payment"||
     typeof user!=="string"||! /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(user)||
     session.metadata?.renova_product!=="client_premium_sandbox"||session.metadata?.supabase_user_id!==user)return result(400);
  if(session.status!=="complete"||session.payment_status!=="paid")return result(200);
  const item=lines?.data?.[0],intent=session.payment_intent,charge=intent?.latest_charge;
  if(!Array.isArray(lines?.data)||lines.data.length!==1||lines.has_more!==false||item?.quantity!==1||
     item.price?.id!==price||item.price?.currency!=="eur"||item.price?.type!=="one_time"||!item.price?.unit_amount||
     session.currency!=="eur"||!Number.isSafeInteger(session.amount_total)||session.amount_total<=0||
     session.automatic_tax?.enabled!==true||session.automatic_tax?.status!=="complete"||
     !["inclusive","exclusive"].includes(item.price.tax_behavior)||item.amount_total!==session.amount_total||
     session.total_details?.amount_discount!==0||(session.total_details?.amount_shipping??0)!==0||
     !intent||intent.livemode!==false||intent.status!=="succeeded"||typeof intent.id!=="string"||
     (expectedIntent&&intent.id!==expectedIntent)||intent.amount_received!==session.amount_total||intent.currency!=="eur"||
     !charge||charge.livemode!==false||charge.paid!==true)return result(409);
  const refunded=charge.disputed===true||charge.refunded===true||charge.amount_refunded>0||event.type==="charge.dispute.created";
  const writer=createClient(db,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const recorded=await writer.rpc("record_client_premium_sandbox_payment",{p_checkout:id,p_intent:intent.id,p_client:user,p_refunded:refunded});
  if(recorded.error||recorded.data!==true)return result(502);
  return result(200);
 }catch(e){return result(e instanceof SyntaxError?400:502);}
}
