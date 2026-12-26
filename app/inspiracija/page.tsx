import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import InspirationGallery from "./inspiration-gallery";

export default async function InspiracijaPage() {
  const store = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const allCookies = store.getAll();
  const hasAuthCookies = allCookies.some(cookie => /^(?:sb-.*-auth-token|supabase-auth-token)(?:\.\d+)?$/.test(cookie.name));
  let clientTools = !hasAuthCookies;
  if (hasAuthCookies && url && key) {
    try {
      const supabase = createServerClient(url,key,{
        cookies: { getAll: () => allCookies, setAll: () => { /* Server Components cannot write response cookies. */ } }
      });
      const { data: { user }, error } = await supabase.auth.getUser();
      if (!error && user) {
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id",user.id).maybeSingle();
        clientTools = !profileError && profile?.role === "client";
      }
    } catch { /* Unverified sessions retain unrestricted public gallery, not client product offers. */ }
  }
  return <InspirationGallery clientTools={clientTools} />;
}
