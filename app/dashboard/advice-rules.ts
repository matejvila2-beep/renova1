import type {Advice} from "./advisor";
import type {ClientJourneyKind} from "./client-suggestion";
export type JourneyProject={id:string;title?:string;status?:string;created_at?:string;city?:string};
export type JourneyQuote={project_id:string;status?:string;project_status?:string|null;project_title?:string|null;created_at?:string};
export type PrivatePlan={id:string;title:string;finished:boolean};
export type Interest={project_id:string;status:string;project_title:string|null;project_status?:string|null;updated_at:string};
type Contractor={company_name?:string|null;services?:string[]|null;service_areas?:string[]|null};
type ClientAdvice=Advice&{tip?:ClientJourneyKind};
const link=(id:string)=>"/projekt/"+encodeURIComponent(id);
const latest=<T extends {created_at?:string}>(list:T[])=>[...list].sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||""));
export const cityKey=(city:string)=>city.trim().normalize("NFC").toLocaleLowerCase("hr-HR");
export function groupClientProjects<T extends JourneyProject>(projects:T[]){
 const ordered=latest(projects);
 return {active:ordered.filter(p=>p.status!=="completed"&&p.status!=="cancelled"),archive:ordered.filter(p=>p.status==="completed"||p.status==="cancelled")};
}
export function clientAdvice(projects:JourneyProject[],quotes:JourneyQuote[],plan:PrivatePlan|null,quotesAvailable:boolean,planAvailable:boolean):ClientAdvice{
 const {active,archive}=groupClientProjects(projects);
 const sent=new Set(quotes.filter(q=>q.status==="sent").map(q=>q.project_id));
 const compare=quotesAvailable?active.find(p=>p.status==="open"&&sent.has(p.id)):undefined;
 if(compare)return {track:"client",phase:3,tip:"compare",title:"Pregledaj pristigle ponude",detail:compare.title||"Tvoj projekt",href:link(compare.id),action:"Otvori projekt i ponude"};
 const work=active.find(p=>p.status==="quoted"||p.status==="in_progress");
 if(work)return {track:"client",phase:4,tip:"work",title:"Nastavi pratiti radove",detail:work.title||"Tvoj projekt",href:link(work.id),action:"Otvori aktivni projekt"};
 if(plan&&!plan.finished)return {track:"private",phase:2,title:"Nastavi svoj privatni plan",detail:plan.title,href:"/moji-planovi/"+encodeURIComponent(plan.id),action:"Otvori privatni plan",hint:"Označi što je gotovo, zapiši prepreku ili dodaj zadnji trošak. Izvođačima se ništa ne šalje."};
 const current=active[0];
 if(current)return {track:"client",phase:2,tip:"brief",title:quotesAvailable?"Provjeri status upita":"Otvori postojeći projekt",detail:current.title||"Tvoj projekt",href:link(current.id),action:"Otvori postojeći projekt"};
 if(plan)return {track:"private",phase:3,title:"Pregledaj dovršene zadatke",detail:plan.title,href:"/moji-planovi/"+encodeURIComponent(plan.id),action:"Otvori sažetak plana",hint:"Svi uneseni zadaci označeni su dovršenima. Pregledaj troškove ili dodaj nešto što još nedostaje."};
 const finished=archive.find(p=>p.status==="completed");
 if(finished)return {track:"client",phase:5,tip:"archive",title:"Pregledaj završenu renovaciju",detail:finished.title||"Tvoj projekt",href:link(finished.id),action:"Otvori završeni projekt"};
 return {track:"client",phase:1,tip:"empty",title:archive.length||!planAvailable?"Pripremi renovaciju":"Pripremi svoju prvu renovaciju",detail:"Odaberi želiš li raditi sam i zadržati privatni plan ili pripremiti upit izvođačima.",href:"/novi-projekt",action:"Odaberi kako krećeš"};
}
export function contractorAdvice(profile:Contractor|null,open:JourneyProject[],quotes:JourneyQuote[],interests:Interest[]):Advice{
 const missing=[
  !profile?.company_name?.trim()&&{label:"naziv obrta ili tvrtke",target:"contractor-company"},
  !profile?.services?.some(item=>item.trim())&&{label:"usluge",target:"contractor-services"},
  !profile?.service_areas?.some(item=>item.trim())&&{label:"područje rada",target:"contractor-city"},
 ].filter((item):item is {label:string;target:string}=>Boolean(item));
 if(missing.length)return {track:"contractor",phase:1,title:"Dopuni osnovne podatke",detail:"Nedostaje: "+missing.map(item=>item.label).join(", ")+".",href:"/izvodac-profil#"+missing[0].target,action:"Dopuni profil",hint:"Usluge i područje rada pomažu ti prepoznati koji upiti imaju smisla."};
 const active=latest(quotes).find(q=>q.status==="accepted"&&q.project_title&&(q.project_status==="quoted"||q.project_status==="in_progress"));
 if(active)return {track:"contractor",phase:4,title:"Nastavi dogovoreni posao",detail:active.project_title!,href:link(active.project_id),action:"Otvori posao",hint:"Provjeri poruke, sljedeću fazu i je li rok dogovoren s klijentom."};
 const interest=interests.find(i=>i.status==="accepted"&&i.project_title&&i.project_status==="open"&&!quotes.some(q=>q.project_id===i.project_id&&q.status==="sent"));
 if(interest)return {track:"contractor",phase:3,title:"Nastavi razgovor s klijentom",detail:interest.project_title!,href:link(interest.project_id),action:"Otvori upit",hint:"Klijent je prihvatio razgovor. Prije ponude potvrdi opseg, rok i što je uključeno."};
 const cities=new Set((profile?.service_areas??[]).map(cityKey).filter(Boolean));
 const near=open.filter(p=>cities.has(cityKey(p.city??"")));
 if(near.length)return {track:"contractor",phase:2,title:"Pregledaj upite u svom području",detail:near.length===1?"Imaš jedan otvoreni upit u gradovima iz profila.":"Otvoreni upiti u gradovima iz profila: "+near.length+".",href:"#otvoreni-projekti",action:"Prikaži moje gradove",profileCities:true,hint:"Provjeri odgovara li ti vrsta radova prije nego pošalješ interes ili ponudu."};
 if(quotes.some(q=>q.status==="sent"))return {track:"contractor",phase:3,title:"Provjeri poslane ponude",detail:"Najmanje jedna ponuda čeka odgovor klijenta.",href:"#moje-ponude",action:"Otvori ponude",hint:"Status se mijenja kad klijent donese odluku. Za dopunu koristi razgovor u projektu."};
 const finished=latest(quotes).find(q=>q.status==="accepted"&&q.project_title&&q.project_status==="completed");
 if(finished)return {track:"contractor",phase:5,title:"Pregledaj završeni posao",detail:finished.project_title!,href:link(finished.project_id),action:"Otvori završeni posao",hint:"Provjeri završne dogovore i zabilježi što želiš primijeniti na sljedećem poslu."};
 if(open.length)return {track:"contractor",phase:2,title:"Pogledaj upite izvan svog područja",detail:"Trenutačno nema novih upita u gradovima iz tvog profila.",href:"#otvoreni-projekti",action:"Otvori sve upite"};
 return {track:"contractor",phase:2,title:"Trenutačno nema novih upita",detail:"Dok čekaš novi upit, provjeri odgovaraju li usluge i gradovi poslovima koje želiš.",href:"/izvodac-profil",action:"Provjeri svoj profil"};
}
export const adminAdvice:Advice={track:"admin",phase:1,title:"Otvori admin pregled",detail:"Tvoj vlasnički pregled i administracija odvojeni su od klijentskih i izvođačkih koraka.",href:"/admin",action:"Otvori admin panel"};
