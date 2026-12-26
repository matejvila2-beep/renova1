import type {MetadataRoute} from "next";
import {marketingUrl} from "@/lib/marketing-metadata";

export default function robots():MetadataRoute.Robots{
 const home=marketingUrl("/");
 return {
  rules:[{
   userAgent:"*",
   allow:"/",
   disallow:["/admin","/dashboard","/api","/auth","/prijava","/reset-lozinke","/novi-projekt","/privatni-planer","/projekt","/izvodac-profil"],
  }],
  sitemap:new URL("/sitemap.xml",home).toString(),
  host:new URL(home).origin,
 };
}
