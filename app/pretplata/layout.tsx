import {marketingMetadata} from "@/lib/marketing-metadata";

export const metadata=marketingMetadata("/pretplata");

export default function PretplataLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
