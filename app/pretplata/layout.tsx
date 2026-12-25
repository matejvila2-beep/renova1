import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Paketi za izvođače",
  description: "Usporedi RENOVA pakete za izvođače i odaberi alate za bolju organizaciju ponuda, projekata i profila.",
};

export default function PretplataLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
