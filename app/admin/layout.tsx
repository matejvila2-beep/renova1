import type { Metadata } from "next";
import {requireRenovaOwner} from "./owner-access";

export const dynamic="force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default async function PrivateRouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireRenovaOwner();
  return children;
}
