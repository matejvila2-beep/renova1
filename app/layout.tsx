import PageStyles from "./style-registry";
import type { Metadata } from "next";
import "./globals.css";
import SkipPublicNavigation from "./skip-public-navigation";
import AnalyticsTracker from "./analytics-tracker";
import {PublicSocialFooter} from "./social-links";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://renova-dom.eu";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "RENOVA — Renovacija, ali pametnije", template: "%s | RENOVA" },
  description: "Planiraj renovaciju doma u Hrvatskoj: pronađi inspiraciju, procijeni troškove, usporedi ponude i poveži se s izvođačima prema gradu i usluzi.",
  applicationName: "RENOVA",
  category: "home improvement",
  openGraph: { type: "website", locale: "hr_HR", siteName: "RENOVA", title: "RENOVA — Renovacija, ali pametnije", description: "Inspiracija za dom, kalkulator troškova renovacije, usporedba ponuda i profili izvođača u Hrvatskoj — sve na jednom mjestu.", url: "/" },
  twitter: { card: "summary", title: "RENOVA — Renovacija, ali pametnije", description: "Osmisli prostor, isplaniraj troškove renovacije i pronađi izvođače na jednom mjestu." },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="hr" data-scroll-behavior="smooth"><body><PageStyles><SkipPublicNavigation /><AnalyticsTracker />{children}<PublicSocialFooter /></PageStyles></body></html>;
}
