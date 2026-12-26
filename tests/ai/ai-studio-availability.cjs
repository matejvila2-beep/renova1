const assert=require("node:assert/strict");const {readFileSync}=require("node:fs");const {stripTypeScriptTypes}=require("node:module");
const route=readFileSync("app/api/ai/visualize/route.ts","utf8");
const source=route.slice(route.indexOf("export function GET()"),route.indexOf("export async function POST")).replace(/^export /gm,"");
const createGET=new Function("process","NextResponse","fetch",stripTypeScriptTypes(source)+"\nreturn GET;");
const env={RENOVA_AI_ENABLED:"true",NEXT_PUBLIC_SUPABASE_URL:"https://fixture.example",NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture",AI_GATEWAY_API_KEY:"fixture",SUPABASE_SERVICE_ROLE_KEY:"fixture"};
const mockResponse={json:(body,options)=>({body,options})};const noIo=()=>{throw Error("Readiness must make no provider calls");};
function available(input,want){const result=createGET({env:input},mockResponse,noIo)();assert.deepEqual(result.body,{available:want});assert.equal(result.options.headers["Cache-Control"],"no-store");}
available({},false);available(env,true);
for(const key of Object.keys(env)){available({...env,[key]:""},false);available({...env,[key]:" "},false);}
available({...env,SUPABASE_SERVICE_ROLE_KEY:"",SERVICE_ROLE_KEY:"legacyFixture"},true);
const page=readFileSync("app/ai/page.tsx","utf8");
assert.match(page,/fetch\("\/api\/ai\/visualize", \{ method:"GET", cache:"no-store" \}\)/);
assert.match(page,/if\(!status.available\)return;[\s\S]*auth.getUser\(\)/);
assert.match(page,/if \(studio!=="available"\|\|!canGenerateImages\)/);
assert.match(page,/AI Studio trenutačno nije dostupan/);
assert.match(page,/Dostupnost AI Studija nije potvrđena/);
assert.doesNotMatch(page,/href="\/pretplata"|nadogradi|otključaj/i);
console.log("AI readiness defaults off, discloses no configuration, makes no AI calls, and avoids an upgrade promise.");
