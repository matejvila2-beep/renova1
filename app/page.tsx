import Home from "./home";
import SeoJsonLd from "./seo-jsonld";
import {websiteJsonLd,webPageJsonLd} from "@/lib/seo-jsonld";
import {marketingMetadata} from "@/lib/marketing-metadata";

export const metadata=marketingMetadata("/");

export default function HomePage(){
 return <><SeoJsonLd value={websiteJsonLd()}/><SeoJsonLd value={webPageJsonLd("/")}/><Home/></>;
}
