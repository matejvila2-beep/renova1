import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://renova-dom.eu";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: siteUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/inspiracija`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/kalkulator`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/izvodaci`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/o-nama`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl}/privatnost`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/uvjeti`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
