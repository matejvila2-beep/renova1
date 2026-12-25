import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pronađi izvođače radova",
  description: "Pronađi izvođače radova za adaptaciju i renovaciju doma u Hrvatskoj. Pregledaj usluge, područja rada i profile te pošalji upit za svoj projekt.",
  alternates: { canonical: "/izvodaci" },
  openGraph: {
    type: "website",
    title: "Izvođači radova za renovaciju | RENOVA",
    description: "Pregledaj profile izvođača, usluge i područja rada te pronađi stručnjake za svoj projekt renovacije.",
    url: "/izvodaci",
  },
};

export default function IzvodaciLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
