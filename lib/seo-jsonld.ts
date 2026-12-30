import {marketingUrl,publicOrigin} from "./marketing-metadata";
import {searchPages,type SearchPath} from "./seo-pages";

const siteId=publicOrigin+"/#website";

export function websiteJsonLd(){
 return {"@context":"https://schema.org","@type":"WebSite","@id":siteId,name:"RENOVA",url:marketingUrl("/"),inLanguage:"hr-HR",description:searchPages["/"].description};
}
export function webPageJsonLd(path:SearchPath){
 const {title,description}=searchPages[path];
 return {"@context":"https://schema.org","@type":"WebPage","@id":marketingUrl(path)+"#webpage",url:marketingUrl(path),name:title,description,inLanguage:"hr-HR",isPartOf:{"@id":siteId}};
}
export function regionGuideBreadcrumbJsonLd(){
 return {"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[
  {"@type":"ListItem",position:1,name:"Početna",item:marketingUrl("/")},
  {"@type":"ListItem",position:2,name:"Renovacija po gradovima",item:marketingUrl("/renovacija-po-gradovima")}
 ]};
}
