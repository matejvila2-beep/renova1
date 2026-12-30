import type {Metadata} from "next";
import {searchPages,type SearchPath} from "./seo-pages";

export const publicOrigin="https://renova-dom.eu";
export const shareImage = {url:publicOrigin+"/opengraph-image",width:1200,height:630,alt:"RENOVA · Planiraj renovaciju doma"};

export function marketingUrl(path:SearchPath){
 return new URL(path,publicOrigin).toString();
}

export function marketingMetadata(path:SearchPath):Metadata{
 const {title,description}=searchPages[path];
 const socialTitle=path==="/"?title:`${title} | RENOVA`;
 const url=marketingUrl(path);
 return {
  title:path==="/"?{absolute:title}:title,
  description,
  alternates:{canonical:url},
  robots:{index:true,follow:true,googleBot:{index:true,follow:true,"max-image-preview":"large","max-snippet":-1,"max-video-preview":-1}},
  openGraph:{type:"website",locale:"hr_HR",siteName:"RENOVA",title:socialTitle,description,url,images:[shareImage]},
  twitter:{card:"summary_large_image",title:socialTitle,description,images:[shareImage.url]},
 };
}
