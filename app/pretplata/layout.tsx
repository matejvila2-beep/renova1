import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Paketi za klijente i izvođače",
  description: "Pogledaj što na RENOVA-i ostaje besplatno i koji su dodatni alati za klijente i izvođače u pripremi.",
};

export default function PretplataLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
