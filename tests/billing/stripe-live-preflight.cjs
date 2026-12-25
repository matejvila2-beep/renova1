const assert = require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const src=stripTypeScriptTypes(readFileSync("lib/renova-billing-live-preflight.ts","utf8")).replace(/^export /gm,"");
const {getLiveBillingPreflight,readVerifiedLiveOffer}=new Function(src+"\nreturn {getLiveBillingPreflight,readVerifiedLiveOffer};")();
const request=new Request("https://renova-dom.eu/api/billing/checkout");
const env={ VERCEL_ENV:"production", RENOVA_PRO_LIVE_PREFLIGHT:"true", RENOVA_PRO_LIVE_TERMS_APPROVED:"true",
  RENOVA_PRO_LIVE_FISCAL_APPROVED:"true",RENOVA_PRO_LIVE_ORIGIN:"https://renova-dom.eu",
  NEXT_PUBLIC_SUPABASE_URL:"https://dgmviopnzgqdwrukkbmm.supabase.co", RENOVA_BILLING_LIVE_SUPABASE_URL:"https://dgmviopnzgqdwrukkbmm.supabase.co",
  RENOVA_PRO_LIVE_STRIPE_RESTRICTED_KEY:"rk_"+"live_"+"Fixture",RENOVA_PRO_LIVE_STRIPE_WEBHOOK_SECRET:"whsec_"+"Fixture",
  RENOVA_PRO_LIVE_SUPABASE_SECRET_KEY:"sb_secret_"+"Fixture",RENOVA_PRO_LIVE_PRICE_ID:"price_Fixture",
  RENOVA_PRO_LIVE_PRODUCT_ID:"prod_Fixture",RENOVA_PRO_LIVE_TAX_TREATMENT:"inclusive"};
const cfg=getLiveBillingPreflight(request,env);assert(cfg);
assert.equal(getLiveBillingPreflight(request,{}),null);
for(const [key,value] of Object.entries({VERCEL_ENV:"preview",RENOVA_PRO_LIVE_PREFLIGHT:"false",
  RENOVA_PRO_LIVE_TERMS_APPROVED:"false",RENOVA_PRO_LIVE_FISCAL_APPROVED:"false",RENOVA_PRO_LIVE_ORIGIN:"https://www.renova-dom.eu",
  NEXT_PUBLIC_SUPABASE_URL:"https://isolated.supabase.co",RENOVA_BILLING_LIVE_SUPABASE_URL:"https://isolated.supabase.co",
  RENOVA_PRO_LIVE_STRIPE_RESTRICTED_KEY:"rk_test_FixtureM",RENOVA_PRO_LIVE_TAX_TREATMENT:"unset",
  RENOVA_PRO_LIVE_SUPABASE_SECRET_KEY:"public-not-secret",RENOVA_BILLING_TEST_READY:"true",
  STRIPE_WEBHOOK_SECRET:env.RENOVA_PRO_LIVE_STRIPE_WEBHOOK_SECRET,
  RENOVA_BILLING_TEST_SUPABASE_SERVICE_KEY:env.RENOVA_PRO_LIVE_SUPABASE_SECRET_KEY})){
  assert.equal(getLiveBillingPreflight(request,{...env,[key]:value}),null,key);
}
assert.equal(getLiveBillingPreflight(new Request("https://preview.example/api/billing/checkout"),env),null);
(async()=>{
 const baseline={id:cfg.stripePrice, product:cfg.stripeProduct, livemode:true,active:true,currency:"eur",billing_scheme:"per_unit",type:"recurring",
  recurring:{interval:"month",interval_count:1,usage_type:"licensed"},tax_behavior:"inclusive",unit_amount:4237};
 const fetcher=(patch)=>async (url,options)=>{
  assert.equal(url,"https://api.stripe.com/v1/prices/price_Fixture");
  assert.equal(options.cache,"no-store");
  return Response.json({...baseline,...patch});
 };
 assert.deepEqual(await readVerifiedLiveOffer(cfg,fetcher({})),{amountMinor:4237,currency:"EUR",interval:"month",taxTreatment:"inclusive"});
 for(const [key,value] of Object.entries({product:"prod_Another",livemode:false,active:false,currency:"usd",billing_scheme:"tiered",type:"one_time",
  recurring:{interval:"month",interval_count:2,usage_type:"licensed"},tax_behavior:"exclusive",unit_amount:0})){
  assert.equal(await readVerifiedLiveOffer(cfg,fetcher({[key]:value})),null,key);
 }
 assert.equal(await readVerifiedLiveOffer(cfg,async()=>Response.json({}, {status:503})),null);
 console.log("Live billing preflight default-off, origin/mode/approval checks and provider offer checks passed.");
})().catch(err=>{console.error(err);process.exitCode=1;});
