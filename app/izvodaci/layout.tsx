import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pronađi izvođače radova",
  description: "Pregledaj izvođače za adaptacije i renovacije, usporedi usluge i pronađi majstore za svoj projekt.",
};

export default function IzvodaciLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
