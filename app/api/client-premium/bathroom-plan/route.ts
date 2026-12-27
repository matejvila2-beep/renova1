import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { buildPremiumBathroomPlan, premiumPlanCsv } from "@/lib/client-premium-bathroom";
import {readBoundedPreviewJson} from "@/lib/bounded-preview-json";
const privateHeaders = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const answer = (message:string,status:number)=>NextResponse.json({message},{status,headers:privateHeaders});

export async function POST(request:Request) {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 // Hard binding prevents test grants from ever enabling functionality in live.
 if(process.env.VERCEL_ENV!=="preview" || process.env.RENOVA_PREMIUM_PLAN_TEST_READY!=="true" ||
    url!=="https://llpmfoudzefuxzowfaps.supabase.co" || !key) return answer("Premium je još u pripremi.",503);
 const token=request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._-]{20,8192})$/i)?.[1];
 if(!token) return answer("Prijavi se za provjeru pristupa.",401);
 const db=createClient(url,key,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {data:{user},error:sessionError}=await db.auth.getUser(token);
 if(sessionError||!user) return answer("Prijava je istekla ili nije valjana.",401);
 const {data:entitled,error}=await db.rpc("has_client_premium_preview");
 if(error) return answer("Sada ne možemo provjeriti Premium pristup.",503);
 if(entitled!==true) return answer("Detaljni plan i CSV dostupni su uz klijentski Premium.",403);
 const parsed=await readBoundedPreviewJson(request,1024);
 if(!parsed.ok)return answer(parsed.status===413?"Unos je predug.":"Neispravan unos.",parsed.status);
 const input=parsed.value;
 if(!input||typeof input!=="object" || !("budget" in input) || !("format" in input))return answer("Nedostaje budžet ili format.",400);
 const scope="scope" in input?input.scope:"full";
 const plan=buildPremiumBathroomPlan(input.budget,scope);
 if(!plan||(input.format!=="csv"&&input.format!=="plan"))return answer("Odaberi opseg i unesi valjan budžet (100–1.000.000 €).",400);
 if(input.format==="csv")return new Response(premiumPlanCsv(plan),{headers:{...privateHeaders,
  "Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="renova-plan-kupaonice.csv"'}});
 return NextResponse.json({plan},{headers:privateHeaders});
}
