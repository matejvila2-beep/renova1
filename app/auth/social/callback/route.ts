import { NextResponse, type NextRequest } from "next/server";
import { socialNext, socialProvider, socialRoleDestination } from "@/lib/social-auth-routing";
import { SOCIAL_COOKIE, activeSocialProviders, socialOrigin, socialServer } from "@/lib/social-auth-server";

export async function GET(request:NextRequest){
 const origin = socialOrigin(request);
 if(!origin)return new Response(null,{status:404});
 const url = new URL(request.url);
 const fallback = new URL("/prijava",origin.origin);
 fallback.searchParams.set("mode","login");
 fallback.searchParams.set("greska","drustvena-prijava");
 try {
  const {jar,supabase} = await socialServer();
  const raw = jar.get(SOCIAL_COOKIE)?.value;
  jar.set(SOCIAL_COOKIE,"",{path:"/auth/social/callback",maxAge:0,httpOnly:true,sameSite:"lax",secure:origin.protocol==="https:"});
  const state = raw ? JSON.parse(raw) : null;
  const provider = socialProvider(typeof state?.provider==="string" ? state.provider : null);
  const next = socialNext(typeof state?.next==="string" ? state.next : null);
  fallback.searchParams.set("next",next);
  const code = url.searchParams.get("code");
  if(!provider||!code||!(await activeSocialProviders()).includes(provider)) return NextResponse.redirect(fallback);
  const {data,error} = await supabase.auth.exchangeCodeForSession(code);
  if(error || !data.user) return NextResponse.redirect(fallback);
  const user=data.user;
  const verified=!!user.email_confirmed_at&&typeof user.email==="string"&&user.identities?.some(identity=>
   identity.provider===provider&&identity.identity_data?.email_verified===true&&typeof identity.identity_data.email==="string"&&identity.identity_data.email.toLowerCase()===user.email!.toLowerCase()
  );
  const {data:profile,error:profileError}=await supabase.from("profiles").select("role").eq("id",user.id).maybeSingle();
  const destination=verified&&!profileError ? socialRoleDestination(profile?.role,next) : null;
  if(!destination){
   await supabase.auth.signOut({scope:"local"});
   return NextResponse.redirect(fallback);
  }
  return NextResponse.redirect(new URL(destination,origin.origin));
 } catch { return NextResponse.redirect(fallback); }
}
