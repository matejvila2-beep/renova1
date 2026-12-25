import type { MetadataRoute } from "next";

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "renova-platform-eta.vercel.app";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${productionHost}`;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: siteUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/inspiracija`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/kalkulator`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/izvodaci`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/ai`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/pretplata`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/o-nama`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];
}
