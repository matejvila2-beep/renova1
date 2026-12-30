import type {MetadataRoute} from "next";
import {searchPages,type SearchPath} from "@/lib/seo-pages";
import {marketingUrl} from "@/lib/marketing-metadata";

export default function sitemap():MetadataRoute.Sitemap{
 // Only stable, useful, indexable canonical public pages. No user/content IDs,
 // query-derived city pages, mock/pilot routes or manufactured lastModified.
 return (Object.keys(searchPages) as SearchPath[]).map(path=>({url:marketingUrl(path)}));
}
