import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Probni planer adaptacije kupaonice u Osijeku",
  description: "Složi usporediv opis adaptacije kupaonice u Osijeku.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};
export default function BathroomPilotLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
