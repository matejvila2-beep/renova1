import "server-only";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const flow = "renova_calculator_preview_v1";
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const calculatorPaymentHeaders = {"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
export function calculatorBillingConfig(request: Request) {
  const env = process.env;
  if (env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_READY !== "true" || env.RENOVA_CLIENT_CALCULATOR_TEST_READY !== "true") return null;
  try {
    const origin = new URL(env.RENOVA_CLIENT_CALCULATOR_TEST_ORIGIN ?? "");
    const db = new URL(env.RENOVA_CLIENT_CALCULATOR_TEST_DATABASE_URL ?? "");
    const requestUrl = new URL(request.url);
    const development = env.VERCEL_ENV === "development" && origin.protocol === "http:" && origin.hostname === "127.0.0.1" &&
      requestUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(requestUrl.hostname) && requestUrl.port === origin.port &&
      db.protocol === "http:" && db.hostname === "127.0.0.1";
    const preview = env.VERCEL_ENV === "preview" && requestUrl.origin === origin.origin && origin.protocol === "https:" &&
      origin.hostname.endsWith(".vercel.app") && origin.hostname !== "renova-platform-eta.vercel.app" &&
      db.protocol === "https:" && db.hostname.endsWith(".supabase.co") && db.hostname !== "dgmviopnzgqdwrukkbmm.supabase.co";
    const stripeKey = env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_KEY || "";
    const signingSecret = env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_WEBHOOK_SECRET || "";
    const priceId = env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_PRICE || "";
    const productId = env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_PRODUCT || "";
    const accountId = env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_ACCOUNT || "";
    const serviceKey = env.RENOVA_CLIENT_CALCULATOR_TEST_SERVICE_KEY || "";
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    if ((!development && !preview) || origin.origin !== env.RENOVA_CLIENT_CALCULATOR_TEST_ORIGIN ||
      db.origin !== env.RENOVA_CLIENT_CALCULATOR_TEST_DATABASE_URL || db.origin !== env.NEXT_PUBLIC_SUPABASE_URL ||
      !/^rk_test_[A-Za-z0-9_]+$/.test(stripeKey) || !/^whsec_[A-Za-z0-9_]+$/.test(signingSecret) ||
      !/^price_[A-Za-z0-9]+$/.test(priceId) || !/^prod_[A-Za-z0-9]+$/.test(productId) ||
      !/^acct_[A-Za-z0-9]+$/.test(accountId) || !serviceKey || !anonKey || serviceKey === anonKey) return null;
    return {origin:origin.origin, database:db.origin, anonKey, serviceKey, stripeKey, signingSecret, priceId, productId, accountId};
  } catch { return null; }
}
export type CalculatorBillingConfig = NonNullable<ReturnType<typeof calculatorBillingConfig>>;
export function calculatorBillingClients(config: CalculatorBillingConfig) {
  return {
    stripe: new Stripe(config.stripeKey, {timeout: 7500, maxNetworkRetries: 1}),
    db: createClient(config.database, config.serviceKey, {auth:{persistSession:false,autoRefreshToken:false}}),
  };
}
const objectId = (value: string | {id: string} | null | undefined) => typeof value === "string" ? value : value?.id;
export async function verifyCalculatorTestAccount(stripe: Stripe, config: Pick<CalculatorBillingConfig,"accountId">) {
  const account = await stripe.rawRequest("GET","/v1/account");
  if (account.id !== config.accountId) throw new Error("account");
}
export async function verifiedCalculatorPrice(stripe: Stripe, config: Pick<CalculatorBillingConfig,"priceId"|"productId"|"accountId">) {
  await verifyCalculatorTestAccount(stripe,config);
  const p = await stripe.prices.retrieve(config.priceId);
  if (p.livemode !== false || p.active !== true || p.type !== "one_time" || p.currency !== "eur" ||
    p.billing_scheme !== "per_unit" || !p.unit_amount || !Number.isInteger(p.unit_amount) || p.unit_amount > 100_000 ||
    objectId(p.product) !== config.productId) throw new Error("price");
  return p.unit_amount;
}
export async function createCalculatorTestSession(stripe: Stripe, config: Pick<CalculatorBillingConfig,"origin"|"priceId">, order: {id:string;createdAt:string;sessionId?:string|null}, user: string) {
  const created = Math.floor(new Date(order.createdAt).getTime() / 1000);
  if (!uuid.test(order.id) || !uuid.test(user) || !Number.isFinite(created) ||
    (order.sessionId ? !/^cs_test_[A-Za-z0-9_]+$/.test(order.sessionId) : created < Date.now()/1000-20*60)) return null;
  const metadata={flow, order:order.id};
  const s = order.sessionId ? await stripe.checkout.sessions.retrieve(order.sessionId) : await stripe.checkout.sessions.create({
    mode:"payment",adaptive_pricing:{enabled:false},line_items:[{price:config.priceId,quantity:1}],
    client_reference_id:order.id,metadata,payment_intent_data:{metadata},
    expires_at:created+60*60,success_url:config.origin+"/kalkulator",cancel_url:config.origin+"/kalkulator",
  },{idempotencyKey:"renova-calculator-sandbox:"+order.id});
  if (s.livemode !== false || s.mode !== "payment" || s.client_reference_id !== order.id || s.metadata?.flow!==flow || s.metadata.order!==order.id || s.status !== "open" || !s.url) return null;
  const checkout = new URL(s.url);
  return checkout.protocol==="https:"&&checkout.hostname==="checkout.stripe.com"&&checkout.pathname.startsWith("/c/pay/cs_test_")?{id:s.id,url:s.url}:null;
}

export type CalculatorEvent = {p_event:string;p_order:string;p_user:string;p_session:string;p_payment:string|null;p_price:string;p_amount:number;p_action:"paid"|"held"|"closed"};
export async function reconcileCalculatorTestEvent(
  stripe: Stripe, event: Stripe.Event, config: Pick<CalculatorBillingConfig,"priceId"|"productId"|"accountId">,
  getOwner: (id:string)=>Promise<string|null>,
): Promise<CalculatorEvent|null> {
  if (event.livemode !== false || event.account || !/^evt_[A-Za-z0-9]+$/.test(event.id)) return null;
  let sid:string|undefined, piFromEvent:string|undefined;
  let reversing=false, closing=false;
  switch(event.type){
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      if(event.data.object.metadata?.flow!==flow) return null;
      sid=event.data.object.id;
      closing=event.type==="checkout.session.expired"||event.type==="checkout.session.async_payment_failed";
      break;
    case "charge.refunded":
      if(!event.data.object.amount_refunded) return null;
      piFromEvent=objectId(event.data.object.payment_intent);
      reversing=true;
      break;
    case "charge.dispute.created":
      piFromEvent=objectId(event.data.object.payment_intent);
      reversing=true;
      break;
    default: return null;
  }
  if(event.api_version!=="2026-12-16.endive")throw new Error("unexpected Stripe event version");
  await verifyCalculatorTestAccount(stripe,config);
  let pi:Stripe.PaymentIntent|undefined;
  if(piFromEvent){
    pi=await stripe.paymentIntents.retrieve(piFromEvent,{expand:["latest_charge"]});
    if(pi.livemode!==false||pi.metadata.flow!==flow||!uuid.test(pi.metadata.order||""))return null;
    const matches=await stripe.checkout.sessions.list({payment_intent:pi.id,limit:2});
    const exact=matches.data.filter(s=>s.metadata?.flow===flow&&s.metadata.order===pi?.metadata.order);
    if(matches.has_more||exact.length!==1)throw new Error("payment session unresolved");
    sid=exact[0].id;
  }
  if(!sid||!/^cs_test_[A-Za-z0-9_]+$/.test(sid))return null;
  const s=await stripe.checkout.sessions.retrieve(sid);
  const order=s.metadata?.order||"";
  if(s.id!==sid||s.livemode!==false||s.mode!=="payment"||s.metadata?.flow!==flow||!uuid.test(order)||
    s.client_reference_id!==order||s.currency!=="eur"||!s.amount_total||s.amount_total!==s.amount_subtotal||
    (s.presentment_details&&(s.presentment_details.presentment_currency!=="eur"||s.presentment_details.presentment_amount!==s.amount_total))) return null;
  const user=await getOwner(order);
  if(!user)return null;
  const lines=await stripe.checkout.sessions.listLineItems(s.id,{limit:2});
  const l=lines.data[0], price=l?.price;
  if(lines.has_more||lines.data.length!==1||l.quantity!==1||l.currency!=="eur"||l.amount_total!==s.amount_total||
     !price||price.id!==config.priceId||price.livemode!==false||price.type!=="one_time"||price.currency!=="eur"||
     price.unit_amount!==s.amount_total||objectId(price.product)!==config.productId) return null;
  const payment=objectId(s.payment_intent);
  const fields={p_event:event.id,p_order:order,p_user:user,p_session:s.id,p_payment:payment||null,p_price:price.id,p_amount:s.amount_total};
  if(closing&&s.payment_status!=="paid"&&(s.status==="expired"||event.type==="checkout.session.async_payment_failed"))return {...fields,p_action:"closed"};
  if(!payment||s.status!=="complete"||s.payment_status!=="paid"||(piFromEvent&&payment!==piFromEvent))return null;
  pi=pi||await stripe.paymentIntents.retrieve(payment,{expand:["latest_charge"]});
  const charge=pi.latest_charge;
  if(pi.id!==payment||pi.livemode!==false||pi.metadata.flow!==flow||pi.metadata.order!==order||
    pi.status!=="succeeded"||pi.currency!=="eur"||pi.amount_received!==s.amount_total||
    (pi.presentment_details&&(pi.presentment_details.presentment_currency!=="eur"||pi.presentment_details.presentment_amount!==s.amount_total))||
    !charge||typeof charge==="string"||charge.livemode!==false||!charge.paid||!charge.captured||
    charge.currency!=="eur"||charge.amount_captured!==s.amount_total||objectId(charge.payment_intent)!==payment) return null;
  if(reversing){
    const reversedCharge=event.type==="charge.refunded"?event.data.object.id:
      event.type==="charge.dispute.created"?objectId(event.data.object.charge):undefined;
    if(reversedCharge!==charge.id)return null;
  }
  return {...fields,p_action:reversing||charge.disputed||charge.refunded||charge.amount_refunded>0?"held":"paid"};
}
