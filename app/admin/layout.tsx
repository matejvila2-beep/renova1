import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";

export const metadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default async function PrivateRouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const ownerEmail = process.env.RENOVA_ADMIN_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) notFound();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {
          // A Server Component cannot set cookies. Sign-in sets them in the Auth flow.
        },
      },
    },
  );

  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user || error) redirect("/prijava?next=%2Fadmin");
  if (!user.email_confirmed_at || user.email?.toLowerCase() !== ownerEmail) notFound();

  // Enforce the existing database-managed role as well. RLS stays authoritative
  // for every underlying query; this layout is not a replacement for it.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin") notFound();

  return children;
}
