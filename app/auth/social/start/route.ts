import { NextResponse, type NextRequest } from "next/server";
import { socialNext, socialProvider } from "@/lib/social-auth-routing";
import { SOCIAL_COOKIE, activeSocialProviders, socialOrigin, socialServer } from "@/lib/social-auth-server";

export async function GET(request:NextRequest){
 const origin = socialOrigin(request);
 if(!origin)return new Response(null,{status:404});
 const url = new URL(request.url);
 const provider = socialProvider(url.searchParams.get("provider"));
 const next = socialNext(url.searchParams.get("next"));
 const fallback = new URL("/prijava",origin.origin);
 fallback.searchParams.set("mode","login");
 fallback.searchParams.set("greska","drustvena-prijava");
 fallback.searchParams.set("next",next);
 if(!provider || !(await activeSocialProviders()).includes(provider)) return NextResponse.redirect(fallback);
 try {
  const {jar,supabase} = await socialServer();
  const {data,error} = await supabase.auth.signInWithOAuth({provider,options:{
   redirectTo:new URL("/auth/social/callback",origin.origin).href,skipBrowserRedirect:true,
   ...(provider === "facebook" ? {scopes:"email"} : {})
  }});
  if(error || !data.url) return NextResponse.redirect(fallback);
  jar.set(SOCIAL_COOKIE,JSON.stringify({provider,next}),{path:"/auth/social/callback",sameSite:"lax",httpOnly:true,secure:origin.protocol==="https:",maxAge:600});
  return NextResponse.redirect(data.url);
 } catch { return NextResponse.redirect(fallback); }
}
