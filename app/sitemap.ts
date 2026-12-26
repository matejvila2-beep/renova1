import type {MetadataRoute} from "next";
import {marketingPages,type MarketingPath} from "@/lib/public-navigation";
import {marketingUrl} from "@/lib/marketing-metadata";

export default function sitemap():MetadataRoute.Sitemap{
 return (Object.keys(marketingPages) as MarketingPath[]).map(path=>({url:marketingUrl(path)}));
}
