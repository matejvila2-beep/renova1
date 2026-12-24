import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata={title:"RENOVA — Renovacija, ali pametnije",description:"Osmisli prostor, isplaniraj renovaciju i pronađi izvođače na jednom mjestu."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="hr"><body>{children}</body></html>}