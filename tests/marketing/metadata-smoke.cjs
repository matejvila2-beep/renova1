const assert=require("node:assert/strict");
const base=process.env.MARKETING_TEST_BASE||"http://127.0.0.1:3100";
const canonical="https://renova-dom.eu";
const publicPages=["/","/kalkulator","/inspiracija","/izvodaci","/o-nama","/pretplata"];
async function check(){
 for(const route of publicPages){
  const res=await fetch(base+route);
  assert.equal(res.status,200,route);
  const html=await res.text();
  // Next emits the root canonical without a trailing slash.
  const url=route==="/"?canonical:canonical+route;
  assert.ok(html.includes('rel="canonical" href="'+url+'"'),route+" missing canonical");
  assert.ok(html.includes('property="og:url" content="'+url+'"'),route+" wrong share URL");
  if(route!=="/")assert.ok(!html.includes('rel="canonical" href="'+canonical+'/"'),route+" wrong homepage canonical");
  if(route==="/kalkulator")assert.match(html,/<title>Kalkulator cijene i trajanja radova \| RENOVA<\/title>/);
 }
 const sitemap=await (await fetch(base+"/sitemap.xml")).text();
 for(const path of publicPages)assert.ok(sitemap.includes("<loc>"+canonical+path+"</loc>"),path);
 assert.ok(!sitemap.includes("<lastmod>"));
 assert.ok(!sitemap.includes("/dashboard"));
 const robots=await (await fetch(base+"/robots.txt")).text();
 assert.match(robots,/Disallow: \/projekt/);
 assert.ok(robots.includes("Sitemap: "+canonical+"/sitemap.xml"));
 const dashboard=await (await fetch(base+"/dashboard")).text();
 assert.match(dashboard,/<meta name="robots" content="noindex, nofollow"/);
 console.log("Canonical routes, rich share URLs, sitemap and private robots verified on the built app.");
}
check().catch(err=>{console.error(err);process.exitCode=1;});
