"use client";
import {usePathname} from "next/navigation";
import {marketingPages} from "@/lib/public-navigation";

export default function SkipPublicNavigation(){
 const pathname=usePathname();
 if(!pathname||!Object.hasOwn(marketingPages,pathname))return null;
 return <a className="renova-skip-link" href="#glavni-sadrzaj">Preskoči navigaciju</a>;
}
