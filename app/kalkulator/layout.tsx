import {marketingMetadata} from "@/lib/marketing-metadata";

export const metadata=marketingMetadata("/kalkulator");

export default function KalkulatorLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
