import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kalkulator troškova renovacije",
  description: "Izračunaj okvirne troškove renovacije po vrstama radova i usporedi cijene materijala i usluga u Hrvatskoj.",
};

export default function KalkulatorLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
