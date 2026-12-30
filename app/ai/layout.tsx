import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Studio za uređenje prostora — u pripremi",
  description: "RENOVA AI Studio je u pripremi. Dok ne bude dostupan, koristi besplatnu inspiraciju i planiranje renovacije.",
  robots:{index:false,follow:false,googleBot:{index:false,follow:false}},
};

export default function AiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
