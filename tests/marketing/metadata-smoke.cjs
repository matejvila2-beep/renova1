const assert=require("node:assert/strict");
const base=process.env.MARKETING_TEST_BASE||"http://127.0.0.1:3100";
const canonical="https://renova-dom.eu";
const publicPages=["/","/kalkulator","/inspiracija","/izvodaci","/o-nama","/pretplata","/radim-sam","/vanjski-radovi","/vanjski-radovi/krov","/vanjski-radovi/dvoriste","/renovacija-po-gradovima"];
const noindexPages=["/admin","/admin/preview","/dashboard","/novi-projekt","/prijava","/privatni-planer","/moji-planovi","/moji-planovi/00000000-0000-4000-8000-000000000001","/projekt/00000000-0000-4000-8000-000000000001","/izvodac-profil","/izvodac/00000000-0000-4000-8000-000000000001","/reset-lozinke","/ai","/pilot/osijek-kupaonica","/pilot/osijek-kupaonica/budzet","/pilot/osijek-kupaonica/usporedba"];
const attr=(html,pattern)=>html.match(pattern)?.[1];
const normalize=value=>new URL(value).href;
async function check(){
 const titles=new Set(),descriptions=new Set();
 for(const route of publicPages){
  const res=await fetch(base+route);
  assert.equal(res.status,200,route);
  const html=await res.text();
  const url=canonical+route;
  assert.equal(normalize(attr(html,/<link rel="canonical" href="([^"]+)"/)),normalize(url),route+" canonical");
  assert.equal(normalize(attr(html,/<meta property="og:url" content="([^"]+)"/)),normalize(url),route+" OG URL");
  assert.match(html,/<meta name="robots" content="index, follow"\//,route+" must be explicitly indexable");
  assert.match(html,/<meta property="og:locale" content="hr_HR"/);
  assert.match(html,/<meta name="twitter:card" content="summary_large_image"/);
  const image=attr(html,/<meta property="og:image" content="([^"]+)"/);
  assert.ok(image?.startsWith(canonical+"/opengraph-image"),route+" must have original share card");
  assert.equal(res.headers.get("x-robots-tag"),null,route+" should not be noindexed in headers");
  const title=attr(html,/<title>([^<]+)<\/title>/);
  const description=attr(html,/<meta name="description" content="([^"]+)"/);
  assert.ok(title&&description,route);
  assert.ok(!titles.has(title)&&!descriptions.has(description),route+" duplicate title/description");
  titles.add(title);descriptions.add(description);
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,route+" unique semantic H1");
  if(route==="/"){
   assert.match(html,/<meta name="google-site-verification" content="287UiKjj5eEHcT6gOQqfwZmiBaKejWdQhtjB177Tngk"/);
   assert.match(html,/"@type":"WebSite"/);
   assert.match(html,/"name":"RENOVA"/);
   assert.match(html,/href="\/renovacija-po-gradovima"/);
  }
  if(route==="/kalkulator"){
   assert.match(html,/<title>Kalkulator cijene i trajanja radova \| RENOVA<\/title>/);
   assert.match(html,/href="\/renovacija-po-gradovima"/);
  }
  if(route==="/renovacija-po-gradovima"){
   for(const city of ["Osijek","Zagreb","Split","Rijeka"])assert.ok(html.includes('href="/kalkulator?city='+city+'"'),city+" link");
   assert.match(html,/"@type":"BreadcrumbList"/);
   assert.match(html,/"@type":"WebPage"/);
   assert.ok(!html.includes('"@type":"LocalBusiness"'));
   assert.ok(!html.includes('"aggregateRating"'));
  }
 }
 const sitemapResponse=await fetch(base+"/sitemap.xml");
 assert.equal(sitemapResponse.status,200);
 assert.match(sitemapResponse.headers.get("content-type"),/application\/xml/);
 const sitemap=await sitemapResponse.text();
 assert.match(sitemap,/<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
 const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>normalize(x[1]));
 assert.deepEqual(new Set(urls),new Set(publicPages.map(path=>normalize(canonical+path))));
 assert.equal(urls.length,publicPages.length);
 assert.ok(!sitemap.includes("<lastmod>"));
 assert.ok(!urls.some(url=>new URL(url).search));
 const robots=await (await fetch(base+"/robots.txt")).text();
 assert.match(robots,/Disallow: \/api\//);
 assert.match(robots,/Disallow: \/auth\//);
 assert.ok(!robots.includes("Disallow: /projekt"),"Google must reach the noindex response");
 assert.ok(!robots.includes("Disallow: /privatni-planer"),"Google must reach the noindex response");
 assert.ok(robots.includes("Sitemap: "+canonical+"/sitemap.xml"));
 for(const path of noindexPages){
  const res=await fetch(base+path,{redirect:"manual"});
  assert.match(res.headers.get("x-robots-tag")||"",/noindex, nofollow/,path+" header");
  if(res.status===200){
   const html=await res.text();
   assert.match(html,/<meta name="robots" content="noindex, nofollow"/,path+" HTML");
  }
 }
 const picture=await fetch(base+"/opengraph-image");
 assert.equal(picture.status,200);
 assert.match(picture.headers.get("content-type"),/image\/png/);
 const png=Buffer.from(await picture.arrayBuffer());
 assert.equal(png.readUInt32BE(16),1200);
 assert.equal(png.readUInt32BE(20),630);
 const filtered=await (await fetch(base+"/kalkulator?city=Rijeka")).text();
 assert.equal(attr(filtered,/<link rel="canonical" href="([^"]+)"/),canonical+"/kalkulator");
 const pricing=await (await fetch(base+"/pretplata?audience=client")).text();
 assert.match(pricing,/<title>Paketi za klijente i izvođače \| RENOVA<\/title>/);
 console.log("11 unique public canonicals/metadata/H1/social cards, Google verification token, 11 sitemap URLs, "+noindexPages.length+" protected/preview/profile noindex paths, valid 1200x630 PNG, four useful city links and query canonical passed.");
}
check().catch(err=>{console.error(err);process.exitCode=1;});
