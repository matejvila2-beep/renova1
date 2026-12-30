import type {MetadataRoute} from "next";
import {marketingUrl} from "@/lib/marketing-metadata";

export default function robots():MetadataRoute.Robots{
 const home=marketingUrl("/");
 return {
  // Private/account screens carry noindex and are not in the sitemap.
  // Leave their safe unauthenticated responses crawlable so Google can read
  // noindex; robots.txt itself cannot prevent URL-only indexing.
  // API and authentication callback endpoints are not search content.
  rules:[{userAgent:"*",allow:"/",disallow:["/api/","/auth/"]}],
  sitemap:new URL("/sitemap.xml",home).toString(),
 };
}
