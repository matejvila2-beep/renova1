import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const reply=(status:number,message:string)=>NextResponse.json({message},{status,headers});

export async function POST(request:Request) {
 const origin=process.env.RENOVA_PREMIUM_BILLING_TEST_ORIGIN;
 const secret=process.env.RENOVA_PREMIUM_STRIPE_TEST_SECRET;
 const price=process.env.RENOVA_PREMIUM_STRIPE_TEST_PRICE;
 const dbUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const service=process.env.RENOVA_PREMIUM_TEST_SERVICE_ROLE;
 if(process.env.VERCEL_ENV!=="preview"||process.env.RENOVA_PREMIUM_BILLING_TEST_READY!=="true"||
    !origin||origin!==new URL(request.url).origin||request.headers.get("origin")!==origin||
    !origin.startsWith("https://renova-platform-")||!origin.endsWith(".vercel.app")||
    !secret||!/^sk_test_/.test(secret)||!price||!/^price_[A-Za-z0-9]+$/.test(price)||
    dbUrl!=="https://llpmfoudzefuxzowfaps.supabase.co"||!anon||!service)return reply(503,"Premium testna naplata nije uključena.");
 const token=request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._-]{20,8192})$/i)?.[1];
 if(!token)return reply(401,"Prijavi se za provjeru testne uplate.");
 try{
  const profileDb=createClient(dbUrl,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
  const {data:{user},error:authError}=await profileDb.auth.getUser(token);
  if(authError||!user)return reply(401,"Prijava nije potvrđena.");
  const {data:profile,error:roleError}=await profileDb.from("profiles").select("role").eq("id",user.id).maybeSingle();
  if(roleError)return reply(503,"Ne možemo provjeriti račun.");
  if(profile?.role!=="client") return reply(403,"Premium je namijenjen klijentskim računima.");
  const raw=await request.text(); if(raw.length>1024)return reply(413,"Zahtjev je predug.");
  const body:unknown=JSON.parse(raw);
  if(!body||typeof body!=="object"||!("sessionId" in body)||typeof body.sessionId!=="string"||
     !/^cs_test_[A-Za-z0-9]{10,180}$/.test(body.sessionId))return reply(400,"Neispravna testna sesija.");
  const stripeGet=async(path:string)=>{
   const response=await fetch("https://api.stripe.com/v1/"+path,{cache:"no-store",
    headers:{Authorization:"Bearer "+secret,"Stripe-Version":"2026-12-16.endive"},signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new Error("Stripe read failed");
   return response.json();
  };
  if((await stripeGet("account"))?.id!=="acct_1UqxhZ0FKLUg3TJA")return reply(503,"Pogrešan testni Stripe račun.");
  const path="checkout/sessions/"+encodeURIComponent(body.sessionId);
  const expand=new URLSearchParams({"expand[]":"payment_intent.latest_charge"});
  const session=await stripeGet(path+"?"+expand.toString());
  if(session?.id!==body.sessionId||session.livemode!==false||session.mode!=="payment"||session.client_reference_id!==user.id||
    session.metadata?.renova_product!=="client_premium_sandbox"||session.metadata?.supabase_user_id!==user.id)
    return reply(404,"Testna uplata nije pronađena za ovaj račun.");
  if(session.status!=="complete"||session.payment_status!=="paid")return reply(409,"Stripe još nije potvrdio testnu uplatu.");
  const lines=await stripeGet(path+"/line_items?limit=2");
  const paidLine=lines?.data?.[0],intent=session.payment_intent;
  if(!Array.isArray(lines?.data)||lines.has_more!==false||lines.data.length!==1||paidLine?.quantity!==1||paidLine.price?.id!==price||
     paidLine.price.currency!=="eur"||paidLine.price.type!=="one_time"||!paidLine.price.unit_amount||
     session.currency!=="eur"||!Number.isSafeInteger(session.amount_total)||session.amount_total<=0||
     session.automatic_tax?.enabled!==true||session.automatic_tax?.status!=="complete"||
     !["inclusive","exclusive"].includes(paidLine.price.tax_behavior)||paidLine.amount_total!==session.amount_total||
     session.total_details?.amount_discount!==0||(session.total_details?.amount_shipping??0)!==0||
     !intent||typeof intent==="string"||intent.livemode!==false||intent.status!=="succeeded"||
     intent.amount_received!==session.amount_total||intent.currency!=="eur")
     return reply(409,"Testna uplata ne odgovara Premium paketu.");
  const charge=intent.latest_charge;
  if(!charge||typeof charge==="string"||charge.livemode!==false||charge.paid!==true||charge.disputed!==false)return reply(409,"Testna transakcija nije potvrđena.");
  const refunded=charge.refunded||charge.amount_refunded>0;
  const writer=createClient(dbUrl,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const recorded=await writer.rpc("record_client_premium_sandbox_payment",{p_checkout:session.id,p_intent:intent.id,p_client:user.id,p_refunded:refunded});
  if(recorded.error||recorded.data!==true)return reply(409,"Testna uplata nije povezana s ovim računom.");
  const entitlement=await profileDb.rpc("has_client_premium_preview");
  if(entitlement.error)return reply(503,"Ne možemo provjeriti pravo pristupa.");
  if(refunded||entitlement.data!==true)return reply(409,"Premium nije aktivan za ovu testnu uplatu.");
  return reply(200,"Testna uplata je potvrđena. Premium je aktivan.");
 } catch(e) {
  if(e instanceof SyntaxError)return reply(400,"Neispravan zahtjev.");
  return reply(502,"Testna provjera Stripea trenutačno nije dostupna.");
 }
}
