export type PlanAudience = "client" | "contractor";
export type PlanName = "free" | "premium" | "pro";
export const planCatalog = {
 client: {
  free: {name:"Free", monthlyCents:0, annualCents:0, activeProjects:1, offersPerMonth:null},
  paid: {name:"Premium", monthlyCents:999, annualCents:7999, activeProjects:3, offersPerMonth:null},
 },
 contractor: {
  free: {name:"Free", monthlyCents:0, annualCents:0, activeProjects:null, offersPerMonth:1},
  paid: {name:"Pro", monthlyCents:1999, annualCents:19990, activeProjects:null, offersPerMonth:15},
 },
} as const;

// Prices and caps describe the approved rollout. They do not constitute a paid
// entitlement or proof of quota enforcement. Purchase remains disabled.
export const planRelease = {billingEnabled:false, aiEnabled:false, quotasEnforced:true, clientEntitlementsEnabled:false} as const;
export type SubscriptionRecord = {plan:unknown; status:unknown; current_period_end?:unknown};
export type EntitlementStatus = "free" | "active" | "unverified";

export function resolveEntitlement(audience:PlanAudience, record:SubscriptionRecord|null, nowMs=Date.now()):EntitlementStatus{
 if(!record)return "unverified";
 if(record.plan==="free" && record.status==="free")return "free";
 if(record.plan!==(audience==="client"?"premium":"pro"))return "unverified";
 if(record.status==="canceled" || record.status==="expired")return "free";
 if(record.status!=="active" || typeof record.current_period_end!=="string")return "unverified";
 const end=Date.parse(record.current_period_end);
 if(!Number.isFinite(end))return "unverified";
 return end>nowMs?"active":"free";
}
export const formatPlanPrice=(cents:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR",minimumFractionDigits:cents===0?0:2,maximumFractionDigits:2}).format(cents/100);
export const freeFeatures = {
 contractor: ["Javni profil s uslugama i područjem rada","Pregled upita, ručna izrada i slanje jedne ponude mjesečno","Poruke s povezanim klijentima i praćenje dogovorenih poslova"],
 client: ["Osnovni kalkulator troškova i trajanja radova s izvorima cijena","Osnovni upit i pojedinačni pregled primljenih ponuda","Osnovni plan i javna galerija ideja","Ispis osnovne procjene iz preglednika"],
} as const;
export const plannedFeatures = {
 contractor: ["Spremljeni predlošci i vlastite stavke za ponude","Verzije ponude i izvoz za klijenta","Profesionalna ponuda u PDF-u, spremna za slanje klijentu","PDF dokumentacija cijele renovacije: radovi, faze, troškovi, izmjene i primopredaja","Evidencija promjena i dodatnih radova"],
 client: ["Detaljan plan radova po fazama, materijali i kontrolne liste","Inspiracija s planom kako ostvariti odabrano uređenje","Strukturirana usporedba dviju ponuda: opseg, PDV i pitanja za izvođača","Profesionalni PDF troškovnik, osobni plan i nalaz usporedbe ponuda","Praćenje troškova, rokova i napretka renovacije"],
} as const;
export const previewModes = [
 {key:"client-free",audience:"client",paid:false,title:"Klijent · Free",label:"Dostupno danas"},
 {key:"client-premium",audience:"client",paid:true,title:"Klijent · Premium",label:"Planirano · nije aktivirano"},
 {key:"contractor-free",audience:"contractor",paid:false,title:"Izvođač · Free",label:"Dostupno danas"},
 {key:"contractor-pro",audience:"contractor",paid:true,title:"Izvođač · Pro",label:"Planirano · nije aktivirano"},
] as const;
