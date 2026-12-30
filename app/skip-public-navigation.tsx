"use client";
import {usePathname} from "next/navigation";
import {isIndexableSearchPage} from "@/lib/seo-pages";

export default function SkipPublicNavigation(){
 const pathname=usePathname();
 if(!pathname||!isIndexableSearchPage(pathname))return null;
 return <a className="renova-skip-link" href="#glavni-sadrzaj">Preskoči navigaciju</a>;
}
