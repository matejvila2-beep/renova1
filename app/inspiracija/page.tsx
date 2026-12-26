import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import InspirationGallery from "./inspiration-gallery";
import {parseSharedIdeaIds} from "./ideas";
import {readInspirationRoom} from "@/lib/inspiration-room";

// The preview-only API is a separate release. The public page must not probe it.
async function canCheckTestPlan() {
  const { VERCEL_ENV, RENOVA_INSPIRATION_PLAN_TEST_READY, RENOVA_INSPIRATION_PLAN_TEST_ORIGIN, RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = process.env;
  if (RENOVA_INSPIRATION_PLAN_TEST_READY !== "true" || (VERCEL_ENV !== "preview" && VERCEL_ENV !== "development") ||
      !RENOVA_INSPIRATION_PLAN_TEST_ORIGIN || !RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL ||
      NEXT_PUBLIC_SUPABASE_URL !== RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL || !NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) return false;
  try {
    const origin = new URL(RENOVA_INSPIRATION_PLAN_TEST_ORIGIN);
    const database = new URL(RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL);
    if (origin.origin !== RENOVA_INSPIRATION_PLAN_TEST_ORIGIN || database.origin !== RENOVA_INSPIRATION_PLAN_TEST_DATABASE_URL ||
        database.hostname === "dgmviopnzgqdwrukkbmm.supabase.co") return false;
    const host = (await headers()).get("host");
    if (VERCEL_ENV === "development") {
      return origin.protocol === "http:" && origin.hostname === "127.0.0.1" &&
        (host === origin.host || host === "localhost" + (origin.port ? ":"+origin.port : "")) &&
        database.protocol === "http:" && database.hostname === "127.0.0.1";
    }
    return origin.protocol === "https:" && host === origin.host && origin.hostname.endsWith(".vercel.app") &&
      origin.hostname !== "renova-platform-eta.vercel.app" && database.protocol === "https:" && database.hostname.endsWith(".supabase.co");
  } catch { return false; }
}

export default async function InspiracijaPage({searchParams}: {searchParams:Promise<{prostor?:string|string[]; ideje?:string|string[]}>}) {
  const query = await searchParams;
  const initialRoom=readInspirationRoom(query.prostor);
  const sharedIdeaIds = parseSharedIdeaIds(query.ideje);
  if (sharedIdeaIds !== null) return <InspirationGallery key={"shared:"+sharedIdeaIds.join(",")} initialRoom="Sve" clientTools={false} sharedIdeaIds={sharedIdeaIds} canCheckPlan={false} />;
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
  return <InspirationGallery key={initialRoom} initialRoom={initialRoom} clientTools={clientTools} sharedIdeaIds={null} canCheckPlan={clientTools && await canCheckTestPlan()} />;
}
