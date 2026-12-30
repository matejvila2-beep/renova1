export const marketingPages={
  "/": {title:"RENOVA | Planiranje renovacije i kalkulator cijena", description:"RENOVA je digitalni asistent za renovaciju doma u Hrvatskoj. Procijeni trošak, isplaniraj radove i pripremi upit izvođaču na jednom mjestu."},
  "/kalkulator": {title:"Kalkulator cijene i trajanja radova", description:"Besplatno složi okvirni troškovnik renovacije. Odaberi grad i vrstu radova, provjeri dostupne izvore, jedinice, materijal i PDV."},
  "/inspiracija": {title:"Ideje za uređenje i renovaciju", description:"Pronađi ideje za kupaonicu, kuhinju i ostale prostorije, filtriraj po stilu i spremi favorite za svoju renovaciju."},
  "/izvodaci": {title:"Pronađi izvođače radova", description:"Pretraži javne profile izvođača po gradu i usluzi ili pripremi upit za svoju renovaciju ako trenutačno nema odgovarajućeg profila."},
  "/o-nama": {title:"O RENOVA-i: digitalni asistent za renovaciju", description:"Upoznaj RENOVA-u, hrvatski digitalni asistent za planiranje renovacije, usporedbu opsega radova i povezivanje klijenata s izvođačima."},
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
