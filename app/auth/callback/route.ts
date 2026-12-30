import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {confirmationFallback,safeLoginDestination} from "@/lib/login-destination";

function redirectOnRequestOrigin(target:URL){
  // A relative Location keeps this host's session cookie in scope, even when a proxy rewrites the server-side host.
  return new NextResponse(null,{status:307,headers:{
    Location:target.pathname+target.search,
    "Cache-Control":"private, no-store",
  }});
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next=requestUrl.searchParams.get("next");
  const destination=new URL(safeLoginDestination(next),requestUrl.origin);

  if (code) {
    // Attach the exchanged session to the exact redirect the browser receives.
    const sessionCookies=NextResponse.next().cookies;
    function redirectWithSession(target:URL){
      const response=redirectOnRequestOrigin(target);
      for(const cookie of sessionCookies.getAll())response.cookies.set(cookie);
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

  return redirectOnRequestOrigin(new URL(confirmationFallback(next),requestUrl.origin));
}
