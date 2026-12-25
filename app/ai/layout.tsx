import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Studio za uređenje prostora",
  description: "Istraži ideje za uređenje i vizualiziraj izgled prostora uz RENOVA AI Studio.",
};

export default function AiLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
