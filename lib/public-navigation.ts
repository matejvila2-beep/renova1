export const marketingPages={
  "/": {title:"RENOVA · Renovacija, ali pametnije", description:"Planiraj renovaciju doma u Hrvatskoj: pronađi inspiraciju, procijeni cijene i trajanje radova te pronađi izvođače prema gradu i usluzi."},
  "/kalkulator": {title:"Kalkulator cijene i trajanja radova", description:"Procijeni cijenu i trajanje renovacije. Pronađi hrvatske cjenike s izvorima, usporedi stavke i složi okvirni troškovnik bez prijave."},
  "/inspiracija": {title:"Ideje za uređenje i renovaciju", description:"Pronađi ideje za kupaonicu, kuhinju i ostale prostorije, filtriraj po stilu i spremi favorite za svoju renovaciju."},
  "/izvodaci": {title:"Pronađi izvođače radova", description:"Pretraži javne profile izvođača po gradu i usluzi ili pripremi upit za svoju renovaciju ako trenutačno nema odgovarajućeg profila."},
  "/o-nama": {title:"O nama", description:"Upoznaj RENOVA-u: mjesto za ideje za uređenje, okvirno planiranje renovacije i pronalazak izvođača u Hrvatskoj."},
  "/pretplata": {title:"Paketi za klijente i izvođače", description:"Pogledaj besplatne mogućnosti RENOVA-e te primjere klijentskog Premiuma i izvođačkog Pro paketa u pripremi."},
} as const;
export type MarketingPath=keyof typeof marketingPages;

const publicAnalyticsPaths=new Set([...Object.keys(marketingPages),"/ai","/pilot/osijek-kupaonica","/pilot/osijek-kupaonica/budzet","/pilot/osijek-kupaonica/usporedba"]);
const publicHosts=new Set(["renova-dom.eu","www.renova-dom.eu","renova-dom.com","www.renova-dom.com"]);
const contractorProfile=/^\/izvodac\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function getPublicAnalyticsPath(hostname:string,pathname:string|null){
 if(!publicHosts.has(hostname)||!pathname||pathname.length>100)return null;
 if(publicAnalyticsPaths.has(pathname))return pathname;
 if(contractorProfile.test(pathname))return "/izvodac/profil";
 return null;
}

export function getPublicReferrerHost(referrer:string){
 if(!referrer)return null;
 try{
  const url=new URL(referrer);
  if(!["https:","http:"].includes(url.protocol)||publicHosts.has(url.hostname)||url.hostname.endsWith(".vercel.app"))return null;
  return url.hostname.length<=255&&url.hostname.includes(".")?url.hostname:null;
 }catch{return null;}
}
