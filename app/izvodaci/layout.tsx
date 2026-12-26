import {marketingMetadata} from "@/lib/marketing-metadata";

export const metadata=marketingMetadata("/izvodaci");

export default function IzvodaciLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
