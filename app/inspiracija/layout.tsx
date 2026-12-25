import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inspiracija za uređenje i renovaciju doma",
  description: "Pronađi ideje za dnevni boravak, kuhinju, kupaonicu i cijeli dom. Istraži stilove uređenja, spremi inspiraciju i pretvori ideje u plan renovacije.",
  alternates: { canonical: "/inspiracija" },
  openGraph: {
    type: "website",
    title: "Inspiracija za uređenje doma | RENOVA",
    description: "Istraži ideje za renovaciju doma, stilove interijera i inspiraciju za svoj sljedeći projekt.",
    url: "/inspiracija",
  },
};

export default function InspirationLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
