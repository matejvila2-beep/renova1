import {marketingMetadata} from "@/lib/marketing-metadata";

export const metadata=marketingMetadata("/inspiracija");

export default function InspiracijaLayout({children}:Readonly<{children:React.ReactNode}>){
 return children;
}
