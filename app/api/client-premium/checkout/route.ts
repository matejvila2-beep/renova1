import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const respond=(status:number,message:string)=>NextResponse.json({message},{status,headers});
export async function POST(request:Request){
 const origin=process.env.RENOVA_PREMIUM_BILLING_TEST_ORIGIN;
 const secret=process.env.RENOVA_PREMIUM_STRIPE_TEST_SECRET;
 const price=process.env.RENOVA_PREMIUM_STRIPE_TEST_PRICE;
 const db=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const service=process.env.RENOVA_PREMIUM_TEST_SERVICE_ROLE;
 if(process.env.VERCEL_ENV!=="preview"||process.env.RENOVA_PREMIUM_BILLING_TEST_READY!=="true"||
    !origin||origin!==new URL(request.url).origin||request.headers.get("origin")!==origin||
    !origin.startsWith("https://renova-platform-")||!origin.endsWith(".vercel.app")||
    !secret||!/^sk_test_/.test(secret)||!price||!/^price_[A-Za-z0-9]+$/.test(price)||
    db!=="https://llpmfoudzefuxzowfaps.supabase.co"||!anon||!service)return respond(503,"Premium testna naplata nije uključena.");
 const token=request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._-]{20,8192})$/i)?.[1];
 if(!token)return respond(401,"Prijavi se kao klijent za testnu naplatu.");
 try{
  const supabase=createClient(db,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
  const auth=await supabase.auth.getUser(token);
  const user=auth.data.user;
  if(auth.error||!user)return respond(401,"Prijava nije potvrđena.");
  const profile=await supabase.from("profiles").select("role").eq("id",user.id).maybeSingle();
  if(profile.error)return respond(503,"Provjera računa nije dostupna.");
  if(profile.data?.role!=="client")return respond(403,"Premium je za klijentske račune.");
  const entitlement=await supabase.rpc("has_client_premium_preview");
  if(entitlement.error)return respond(503,"Provjera Premium pristupa nije dostupna.");
  if(entitlement.data===true)return respond(409,"Premium je već aktivan.");
  const authHeaders={Authorization:"Bearer "+secret,"Stripe-Version":"2026-12-16.endive"};
  const stripeGet=async(path:string)=>{
   const response=await fetch("https://api.stripe.com/v1/"+path,{cache:"no-store",headers:authHeaders,signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new Error("Stripe read failed");
   return response.json();
  };
  const [account,offer,tax]=await Promise.all([stripeGet("account"),stripeGet("prices/"+encodeURIComponent(price)),stripeGet("tax/settings")]);
  if(account?.id!=="acct_1UqxhZ0FKLUg3TJA"||offer?.id!==price||offer?.livemode!==false||
     offer?.active!==true||offer?.type!=="one_time"||offer?.currency!=="eur"||
     offer?.lookup_key!=="renova_client_premium_one_time_test"||!Number.isSafeInteger(offer?.unit_amount)||offer.unit_amount<=0)
     return respond(503,"Točna testna Premium cijena nije konfigurirana.");
  if(tax?.livemode!==false||tax?.status!=="active"||!tax?.head_office?.address||
     !["inclusive","exclusive"].includes(offer.tax_behavior))return respond(503,"Najprije dovrši postavke Stripe Taxa i porezni tretman testne cijene.");
  const writer=createClient(db,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const reservation=await writer.rpc("reserve_renova_client_premium_checkout",{p_client:user.id}).maybeSingle();
  const attempt=reservation.data as {attempt_id?:string;expires_epoch?:number}|null;
  if(reservation.error||!attempt?.attempt_id||!Number.isSafeInteger(attempt.expires_epoch))
    return respond(409,"Postojeći Premium pristup ili rezervacija nije dostupna.");
  const form=new URLSearchParams({mode:"payment",expires_at:String(attempt.expires_epoch),
   "payment_method_types[0]":"card","line_items[0][price]":price,"line_items[0][quantity]":"1",
   "adaptive_pricing[enabled]":"false","automatic_tax[enabled]":"true",billing_address_collection:"required","metadata[renova_product]":"client_premium_sandbox",
   "metadata[supabase_user_id]":user.id,"metadata[renova_checkout_attempt]":attempt.attempt_id,
   "payment_intent_data[metadata][renova_product]":"client_premium_sandbox",
   "payment_intent_data[metadata][supabase_user_id]":user.id,client_reference_id:user.id,
   success_url:origin+"/kalkulator/premium-plan?test_checkout=success&session_id={CHECKOUT_SESSION_ID}",
   cancel_url:origin+"/kalkulator/premium-plan?test_checkout=cancel"});
  const out=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",body:form,cache:"no-store",
   headers:{...authHeaders,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"renova-premium-sandbox-"+attempt.attempt_id},signal:AbortSignal.timeout(15000)});
  const session=await out.json().catch(()=>null);
  if(!out.ok||session?.livemode!==false||session?.status!=="open"||typeof session.url!=="string")
   return respond(409,"Stripe nije otvorio novu testnu naplatu. Provjeri postojeću sesiju ili pokušaj poslije.");
  const url=new URL(session.url);
  if(url.origin!=="https://checkout.stripe.com")return respond(503,"Stripe adresa nije potvrđena.");
  return NextResponse.json({url:url.href},{headers});
 }catch{return respond(502,"Testni Checkout trenutno nije dostupan.");}
}
