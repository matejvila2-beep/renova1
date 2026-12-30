export type PlanAudience = "client" | "contractor";
export const freeFeatures = {
 contractor: ["Javni profil s uslugama i područjem rada","Pregled upita, ručna izrada i slanje ponuda","Poruke s klijentima i praćenje dogovorenih poslova"],
 client: ["Osnovni kalkulator troškova i trajanja radova s izvorima cijena","Osnovni upit i pregled primljenih ponuda","Galerija ideja i ručna usporedba dviju ponuda za kupaonicu","Ispis osnovne procjene iz preglednika"],
} as const;
export const plannedFeatures = {
 contractor: ["Spremljeni predlošci i vlastite stavke za ponude","Verzije ponude i izvoz za klijenta","Profesionalna ponuda u PDF-u, spremna za slanje klijentu","PDF dokumentacija cijele renovacije: radovi, faze, troškovi, izmjene i primopredaja","Evidencija promjena i dodatnih radova"],
 client: ["Redoslijed i popis radova za tvoj prostor","Dvije ideje za uređenje, s razlogom za odabir","Provjera opsega i PDV-a te pitanja za izvođača","Profesionalni PDF troškovnik, osobni plan i nalaz usporedbe ponuda"],
} as const;
export const previewModes = [
 {key:"client-free",audience:"client",paid:false,title:"Klijent · Free",label:"Dostupno danas"},
 {key:"client-premium",audience:"client",paid:true,title:"Klijent · Premium",label:"Planirano · nije aktivirano"},
 {key:"contractor-free",audience:"contractor",paid:false,title:"Izvođač · Free",label:"Dostupno danas"},
 {key:"contractor-pro",audience:"contractor",paid:true,title:"Izvođač · Pro",label:"Planirano · nije aktivirano"},
] as const;
