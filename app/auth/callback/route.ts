import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {confirmationFallback,safeLoginDestination} from "@/lib/login-destination";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next=requestUrl.searchParams.get("next");
  const destination=new URL(safeLoginDestination(next),requestUrl.origin);

  if (code) {
    // Attach the exchanged session to the exact redirect the browser receives.
    const sessionCookies=NextResponse.next().cookies;
    function redirectWithSession(target:URL){
      const response=NextResponse.redirect(target);
      for(const cookie of sessionCookies.getAll())response.cookies.set(cookie);
      response.headers.set("Cache-Control","private, no-store");
      return response;
    }
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              sessionCookies.set(name, value, options);
            });
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const role = data.user?.user_metadata?.role;
      if (destination.pathname === "/reset-lozinke") {
        return redirectWithSession(destination);
      }
      if (role === "contractor") {
        const onboarding = new URL("/izvodac-profil", requestUrl.origin);
        onboarding.searchParams.set("potvrda", "uspjeh");
        onboarding.searchParams.set("next", destination.pathname + destination.search);
        return redirectWithSession(onboarding);
      }
      destination.searchParams.set("potvrda", "uspjeh");
      return redirectWithSession(destination);
    }
  }

  const fallback=NextResponse.redirect(new URL(confirmationFallback(next),requestUrl.origin));
  fallback.headers.set("Cache-Control","private, no-store");
  return fallback;
}
