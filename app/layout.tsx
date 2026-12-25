import type { Metadata } from "next";
import "./globals.css";

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "renova-platform-eta.vercel.app";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${productionHost}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "RENOVA — Renovacija, ali pametnije",
    template: "%s | RENOVA",
  },
  description:
    "Osmisli prostor, isplaniraj troškove renovacije i pronađi izvođače na jednom mjestu. RENOVA povezuje ideje, planiranje i majstore.",
  applicationName: "RENOVA",
  category: "home improvement",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "hr_HR",
    siteName: "RENOVA",
    title: "RENOVA — Renovacija, ali pametnije",
    description:
      "Od prve ideje do zadnjeg detalja — osmisli prostor, isplaniraj troškove i poveži se s izvođačima.",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "RENOVA — Renovacija, ali pametnije",
    description:
      "Osmisli prostor, isplaniraj troškove renovacije i pronađi izvođače na jednom mjestu.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="hr">
      <body>{children}</body>
    </html>
  );
}
