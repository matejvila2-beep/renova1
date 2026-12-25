import type { MetadataRoute } from "next";

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "renova-platform-eta.vercel.app";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${productionHost}`;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/dashboard",
          "/api",
          "/auth",
          "/prijava",
          "/reset-lozinke",
          "/novi-projekt",
          "/projekt",
          "/izvodac-profil",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
