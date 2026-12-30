import PageStyles from "./style-registry";
import type { Metadata } from "next";
import "./globals.css";
import SkipPublicNavigation from "./skip-public-navigation";
import AnalyticsTracker from "./analytics-tracker";
import {PublicSocialFooter} from "./social-links";

import {publicOrigin} from "@/lib/marketing-metadata";

export const metadata: Metadata = {
  metadataBase: new URL(publicOrigin),
  title: { default: "RENOVA — Renovacija, ali pametnije", template: "%s | RENOVA" },
  verification:{google:"287UiKjj5eEHcT6gOQqfwZmiBaKejWdQhtjB177Tngk"},
  description: "Planiraj renovaciju doma u Hrvatskoj: pronađi inspiraciju, procijeni troškove, usporedi ponude i poveži se s izvođačima prema gradu i usluzi.",
  applicationName: "RENOVA",
  category: "home improvement",
  // Indexability is opt-in via marketingMetadata for audited public pages.
  robots: { index:false, follow:false, googleBot:{index:false,follow:false} },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="hr" data-scroll-behavior="smooth"><body><PageStyles><SkipPublicNavigation /><AnalyticsTracker />{children}<PublicSocialFooter /></PageStyles></body></html>;
}
