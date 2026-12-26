import type {Metadata} from "next";
import {marketingPages,type MarketingPath} from "./public-navigation";

const publicOrigin="https://renova-dom.eu";

export function marketingUrl(path:MarketingPath){
 return new URL(path,publicOrigin).toString();
}

export function marketingMetadata(path:MarketingPath):Metadata{
 const {title,description}=marketingPages[path];
 const socialTitle=path==="/"?title:`${title} | RENOVA`;
 const url=marketingUrl(path);
 return {
  title:path==="/"?{absolute:title}:title,
  description,
  alternates:{canonical:url},
  openGraph:{type:"website",locale:"hr_HR",siteName:"RENOVA",title:socialTitle,description,url},
  twitter:{card:"summary",title:socialTitle,description},
 };
}
