import {marketingPages,type MarketingPath} from "./public-navigation";

// Search discovery and analytics are separate concerns. Do not silently expand
// the database analytics allowlist when adding public informational pages.
export const additionalSeoPages = {
 "/radim-sam":{title:"Samostalna renovacija: plan radova i troškova",description:"Planiraš renovaciju bez izvođača? Pronađi ideje, procijeni trošak i složi privatni popis radova. Nacrte spremaš nakon prijave."},
 "/vanjski-radovi":{title:"Fasada i vanjski radovi: plan i procjena",description:"Izračunaj okvirnu površinu fasade, odvoji izolaciju i skelu te pripremi opseg za usporedivu ponudu. Procjena nije konačna cijena."},
 "/vanjski-radovi/krov":{title:"Obnova krova: plan radova i budžet",description:"Pripremi opis zamjene pokrova, obnove krova ili sanacije prokišnjavanja. Zasebno planiraj površinu, limariju i opseg ponude."},
 "/vanjski-radovi/dvoriste":{title:"Uređenje dvorišta: površina i plan radova",description:"Planiraj popločenje, pripremu podloge i odvodnju. Pripremi mjere i opis opsega prije traženja ponuda za vanjske radove."},
 "/renovacija-po-gradovima":{title:"Renovacija po gradovima: Osijek, Zagreb, Split i Rijeka",description:"Odaberi grad, provjeri dostupne cjenovne izvore i složi okvirnu procjenu. Vodič za renovaciju u Osijeku, Zagrebu, Splitu i Rijeci."},
} as const;

export const searchPages = {...marketingPages,...additionalSeoPages} as const;
export type SearchPath = MarketingPath | keyof typeof additionalSeoPages;
export function isIndexableSearchPage(path:string):path is SearchPath{
 return Object.hasOwn(searchPages,path);
}
