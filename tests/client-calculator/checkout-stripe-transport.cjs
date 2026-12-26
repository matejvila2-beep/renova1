// Test runner preload only. Never imported by application code.
const assert=require("node:assert/strict");
const http=require("node:http"),https=require("node:https");
assert.equal(process.env.GITHUB_ACTIONS,"true");
assert.equal(process.env.VERCEL_ENV,"development");
assert.equal(process.env.RENOVA_CLIENT_CALCULATOR_STRIPE_TEST_KEY,"rk_test_fixture");
const original=https.request;
https.request=function(options,...args){
 if(typeof options==="object" && options.host==="api.stripe.com"){
   assert.equal(options.headers.Authorization ?? options.headers.authorization,"Bearer rk_test_fixture");
   return http.request({...options,host:"127.0.0.1",hostname:"127.0.0.1",port:18765,protocol:"http:",agent:false},...args);
 }
 const host=typeof options==="object"?(options.host||options.hostname):String(options);
 assert.ok(!String(host).includes("stripe.com"),"Fixture runner refuses any outbound Stripe call");
 return original.call(this,options,...args);
};
