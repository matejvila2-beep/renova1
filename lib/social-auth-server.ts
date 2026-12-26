import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { socialProviders } from "@/lib/social-auth-routing";

export function socialOrigin(request: Request): URL | null {
 try {
  const configured=new URL(process.env.RENOVA_SOCIAL_ORIGIN || "");
  if((configured.protocol!=="https:" && !(configured.protocol==="http:" && ["127.0.0.1","localhost"].includes(configured.hostname))) ||
   configured.username||configured.password||configured.pathname!=="/"||configured.search||configured.hash||
   request.headers.get("host")!==configured.host) return null;
  return configured;
 } catch { return null; }
}
export const SOCIAL_COOKIE = "renova_social_attempt";
export async function activeSocialProviders(){
 const enabled = socialProviders.filter(provider => provider === "google" ? process.env.RENOVA_GOOGLE_OAUTH_ENABLED === "true" : process.env.RENOVA_FACEBOOK_OAUTH_ENABLED === "true");
 if (!enabled.length) return [];
 try {
  const auth = new URL("/auth/v1/settings", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const response = await fetch(auth, {headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!},cache:"no-store",signal:AbortSignal.timeout(3000)});
  if (!response.ok) return [];
  const settings = await response.json();
  return enabled.filter(provider => settings?.external?.[provider] === true);
 } catch { return []; }
}
export async function socialServer(){
 const jar = await cookies();
 const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
  cookies:{getAll:()=>jar.getAll(),setAll:values=>values.forEach(({name,value,options})=>jar.set(name,value,options))}
 });
 return {jar,supabase};
}
