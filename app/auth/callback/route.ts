import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

function safeNext(value:string|null,origin:string):URL{
  if(!value||!value.startsWith("/")||value.startsWith("//")||value.includes("\\"))return new URL("/dashboard",origin);
  return new URL(value,origin);
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const destination=safeNext(requestUrl.searchParams.get("next"),requestUrl.origin);

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const role = data.user?.user_metadata?.role;
      if (destination.pathname === "/reset-lozinke") {
        return NextResponse.redirect(destination);
      }
      if (role === "contractor") {
        const onboarding = new URL("/izvodac-profil", requestUrl.origin);
        onboarding.searchParams.set("potvrda", "uspjeh");
        onboarding.searchParams.set("next", destination.pathname + destination.search);
        return NextResponse.redirect(onboarding);
      }
      destination.searchParams.set("potvrda", "uspjeh");
      return NextResponse.redirect(destination);
    }
  }

  return NextResponse.redirect(new URL("/prijava?greska=potvrda", requestUrl.origin));
}
