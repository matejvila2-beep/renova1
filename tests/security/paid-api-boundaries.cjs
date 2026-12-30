const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { stripTypeScriptTypes } = require("node:module");

// Compile the actual route handlers and replace I/O with explicit fixtures.
// No production network, Storage, Stripe or AI requests are made in these tests.
function route(name, env, createClient = () => { throw Error("Unexpected DB call"); }) {
  const source = readFileSync("app/api/" + name + "/route.ts", "utf8")
    .replace(/^import .*;\s*$/gm, "")
    .replace(/^export /gm, "");
  const factory = new Function("process", "NextResponse", "createClient", "randomUUID", "fetch",
    stripTypeScriptTypes(source, {mode:"transform"}) + "\nreturn POST;");
  return factory({env}, Response, createClient, () => "synthetic-request", () => { throw Error("Unexpected provider call"); });
}
const configured = {
  NEXT_PUBLIC_SUPABASE_URL: "https://fixture.invalid",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "fixture-public",
  SUPABASE_SERVICE_ROLE_KEY: "fixture-service",
  AI_GATEWAY_API_KEY: "fixture-gateway",
  STRIPE_SECRET_KEY: "sk_test_fixture",
};
const request = body => new Request("https://fixture.invalid", {
  method:"POST", headers:{authorization:"Bearer synthetic-token","content-type":"application/json"},
  body: JSON.stringify(body),
});
const denyIfTouched = {get headers(){throw Error("Disabled route read request before gate");}};

(async () => {
  for (const name of ["ai/quote","ai/review-external-quote","ai/visualize"]) {
    for (const flag of [undefined, "", "false", "True", " true "]) {
      const response = await route(name, {...configured, RENOVA_AI_ENABLED: flag})(denyIfTouched);
      assert.equal(response.status, 503, name + " is off by default even if every credential exists");
    }
  }
  for(const name of ["billing/checkout", "billing/portal"]) {
    for(const [renova,stripe] of [[undefined, "true"],["true", undefined],["false","true"],["true","false"],[undefined,undefined]]) {
      const response=await route(name,{...configured, RENOVA_BILLING_ENABLED:renova, STRIPE_BILLING_ENABLED:stripe})(denyIfTouched);
      assert.equal(response.status,503, name + " requires both feature flags");
    }
  }
  const enabled = {...configured,RENOVA_AI_ENABLED:"true"};
  const user = {id:"00000000-0000-0000-0000-000000000001"};
  const projectId = "00000000-0000-0000-0000-000000000002";
  const foreign = "00000000-0000-0000-0000-000000000003";
  const file = "file.pdf";
  const query = value => ({select(){return this},eq(){return this},single:async()=>({data:value,error:null})});
  for (const [filePath, expected] of [
    [foreign+"/"+projectId+"/"+file,403],
    [user.id+"/"+foreign+"/"+file,403],
    [user.id+"/"+projectId+"/../"+file,403],
    [user.id+"/"+projectId+"/%2e%2e",403],
    [user.id+"/"+projectId+"/a\\b.pdf",403],
    [user.id+"/"+projectId+"/"+file,502],
  ]) {
    let ownerSigningCount=0, privilegedSigningCount=0;
    const userDb={
      auth:{getUser:async()=>({data:{user},error:null})},
      storage:{from:bucket=>{assert.equal(bucket,"external-quotes"); return {createSignedUrl:async(path,ttl)=>{assert.equal(path,filePath);assert.equal(ttl,120);ownerSigningCount++;return {data:null,error:new Error("synthetic denied storage policy")};}};}},
    };
    const admin={
      from:table=>table==="external_quotes" ? query({id:"synthetic-quote",client_id:user.id,project_id:projectId,file_path:filePath,mime_type:"application/pdf"}) : query({client_id:user.id}),
      storage:{from:()=>{privilegedSigningCount++;throw Error("Service role must never sign client-supplied path");}},
    };
    const handler=route("ai/review-external-quote",enabled,(_,key)=>key===configured.NEXT_PUBLIC_SUPABASE_ANON_KEY?userDb:admin);
    const response=await handler(request({quoteId:"synthetic-quote",city:"Zagreb"}));
    assert.equal(response.status,expected,"Filename path must be bound to both authenticated owner and project");
    assert.equal(privilegedSigningCount,0);
    assert.equal(ownerSigningCount,expected===502?1:0);
  }
  const checkoutDb={auth:{getUser:async()=>({data:{user},error:null})},from:()=>query({role:"contractor"})};
  for (const key of ["constructor","toString","__proto__","valueOf","unknown"]) {
    const response=await route("billing/checkout",{...configured,RENOVA_BILLING_ENABLED:"true",STRIPE_BILLING_ENABLED:"true"},()=>checkoutDb)(request({priceKey:key}));
    assert.equal(response.status,400,"Unknown and prototype property plan key denied");
  }
  console.log("Passed disabled paid API guards, cross-owner/project storage path checks, user-only signing and checkout allowlist tests.");
})().catch(error=>{console.error(error);process.exitCode=1;});
