import "server-only";

type Room="bathroom"|"kitchen"|"living-room";
type Scope="refresh"|"renovation";
type PlanInput={room:Room;scope:Scope};
type Phase={title:string;steps:string[];materials:string[];verify:string[]};
const rooms:Record<Room,string>={bathroom:"Kupaonica",kitchen:"Kuhinja","living-room":"Dnevni boravak"};
const plans:Record<Room,Record<Scope,Phase[]>>={
 bathroom:{
  refresh:[
   {title:"Provjeri što može ostati",steps:["Popiši elemente koje zadržavaš: pločice, sanitarije, ormarić i rasvjetu.","Fotografiraj postojeće spojeve i izmjeri razmak između rupa prije kupnje pribora."],materials:["Metar","Popis postojećih modela i dimenzija"],verify:["Nema znakova propuštanja ili vlage; ako ih ima, prvo utvrdi uzrok s izvođačem."]},
   {title:"Odaberi završne detalje",steps:["Uskladi najviše dvije završne obrade, npr. krom i toplo drvo.","Za ogledalo ili ormarić zabilježi ukupnu dubinu, način pričvršćenja i prolaz vrata."],materials:["Ogledalo ili ormarić","Kompatibilni držači i pribor","Uzorci završnih obrada"],verify:["Izvođač je provjerio podlogu i mjesta skrivenih instalacija gdje se buši."]},
   {title:"Preuzmi osvježenu prostoriju",steps:["Provjeri da se svi elementi otvaraju i da ništa ne smeta prolazu.","Dogovori kako čistiti nove površine i sačuvaj podatke o modelima."],materials:["Popis proizvoda","Upute za održavanje"],verify:["Završi pregled pri dnevnom i umjetnom svjetlu."]},
  ],
  renovation:[
   {title:"Zaključi raspored i opseg",steps:["Označi što ostaje, a što se premješta, uključujući odvod, tuš i ventilaciju.","Od izvođača traži zasebne stavke za skidanje, odvoz i pripremu podloge."],materials:["Kotirani tlocrt","Fotografije priključaka","Popis postojeće opreme"],verify:["Raspored i izvedivost instalacija provjereni su prije naručivanja."]},
   {title:"Dogovori pregled prije oblaganja",steps:["Dogovori pregled podloge i instalacija prije nego ih prekriju pločice.","Traži objašnjenje sustava hidroizolacije i potvrdu kada je spreman za sljedeću fazu."],materials:["Kompatibilan hidroizolacijski sustav","Pločice s dogovorenim batchom","Završni profili i uzorci fuga"],verify:["Detalji oko odvoda i prodora obuhvaćeni su ponudom; fotografije prije prekrivanja spremljene su kod klijenta."]},
   {title:"Preuzmi radove i dokumentaciju",steps:["S izvođačem provjeri odvodnju, vidljive spojeve, rad ventilacije i otvaranje vrata.","Zabilježi detalje koje treba popraviti prije završnog preuzimanja."],materials:["Upute i jamstva","Rezervne pločice iz iste serije","Popis otvorenih stavki"],verify:["Nema znakova curenja pri dogovorenim provjerama."]},
  ],
 },
 kitchen:{
  refresh:[
   {title:"Snimi postojeću kuhinju",steps:["Fotografiraj unutrašnjost i rubove korpusa; zapiši širinu i visinu svakih vrata.","Isprobaj postojeće okove i izdvoji što se mijenja od onoga što se može zadržati."],materials:["Metar","Popis fronti i ručkica"],verify:["Ne naručuj nove fronte prije provjere položaja i modela okova."]},
   {title:"Napravi jedan probni uzorak",steps:["Usporedi uzorke fronte ili radne plohe u kuhinji, kraj postojeće rasvjete.","Prvo provjeri jednu frontu i jednu ručkicu prije narudžbe cijele serije."],materials:["Uzorak fronte","Probna ručkica","Uzorak radne plohe, ako se mijenja"],verify:["Fronta i ručkica ne udaraju u zid, uređaj ili susjednu frontu."]},
   {title:"Završi i uskladi održavanje",steps:["Provjeri zatvaranje fronti i izvlačenje ladica pod uobičajenim opterećenjem.","Zabilježi upute za završnu obradu prije prvog čišćenja."],materials:["Upute za održavanje","Rezervni komad istog okova"],verify:["Završna obrada čitava je uz rubove i oko radne plohe."]},
  ],
  renovation:[
   {title:"Zaključaj raspored prema stvarnim uređajima",steps:["Ucrtaj put od hladnjaka do sudopera i ploče, s vratima i ladicama u otvorenom položaju.","Prije proizvodnje potvrdi naziv i izvedbene mjere svakog ugradbenog uređaja."],materials:["Tlocrt s mjerama","Tehnički listovi uređaja","Skica radne plohe i izreza"],verify:["Priključci i ventilacija usklađeni su s nacrtom i uputama uređaja."]},
   {title:"Dogovori redoslijed i granice ponude",steps:["Odredi tko mjeri nakon pripreme zida te tko radi priključke, oblogu i završni spoj radne plohe.","Dogovori datum završne izmjere i čime ostaje opremljen prostor između faza."],materials:["Radni nacrt po elementima","Uzorci fronte, okova i radne plohe","Popis spojeva i rubova"],verify:["U ponudi piše što obuhvaća demontažu, odvoz, montažu i priključke."]},
   {title:"Preuzmi funkcionalnu kuhinju",steps:["S ekipama provjeri rad uređaja, slavine, ladica i spojeva prema dogovoru.","Zatraži specifikaciju okova, upute za površine i popis uočenih nedostataka."],materials:["Jamstva i servisni kontakti","Rezervni okovi","Zapisnik preuzimanja"],verify:["Vrata uređaja i ladice otvaraju se bez sudaranja."]},
  ],
 },
 "living-room":{
  refresh:[
   {title:"Oslobodi prolaze prije kupnje",steps:["Ucrtaj postojeći namještaj i označi najčešći prolaz od ulaza prema prozoru.","Papirnatom trakom označi tlocrt novog tepiha i najvećeg komada na podu."],materials:["Metar","Papirnata traka","Skica namještaja"],verify:["Namještaj ne priječi prolaz, otvaranje prozora ni pristup utičnicama."]},
   {title:"Složi uzorke pri stvarnom svjetlu",steps:["Pogledaj uzorke boje, tkanine i drva ujutro i pod večernjom rasvjetom.","Odvoji glavnu rasvjetu od rasvjete za čitanje ili gledanje TV-a."],materials:["Uzorci boje i tkanina","Plan položaja svjetiljki"],verify:["Provjeri odsjaj u ekranu prije odabira svjetiljke i zavjesa."]},
   {title:"Dovrši samo provjerene odabire",steps:["Provjeri dimenzije dostave, uključujući ulaz i stubište.","Sačuvaj oznaku nijanse boje i upute za tkanine."],materials:["Mjere ulaza","Oznake proizvoda i boja"],verify:["Raspored je upotrebljiv uz uobičajenu svakodnevnu uporabu."]},
  ],
  renovation:[
   {title:"Planiraj funkcije i priključke",steps:["Označi zone sjedenja, rada i odlaganja te gdje trebaju mreža i rasvjeta.","S izvođačem provjeri planirane promjene zida, podloge i instalacija prije radova."],materials:["Tlocrt sa zonama","Mjere namještaja","Popis opreme i priključaka"],verify:["Za zahvate na instalacijama ili konstrukciji angažiran je odgovarajući stručnjak."]},
   {title:"Uskladi pod, zidove i rasvjetu",steps:["Provjeri zahtjeve podne obloge i način prijelaza prema susjednim prostorijama.","Dogovori gdje ostaje pristup priključcima nakon oblaganja ili ugradnje namještaja."],materials:["Uzorak podne obloge","Prijelazne i završne letvice","Uzorci boje i plan rasvjete"],verify:["Izvođač potvrđuje da je podloga prikladna i spremna prema uputama odabranog materijala."]},
   {title:"Pregledaj završne detalje",steps:["Pregledaj spojeve, rubove i površine po dnevnom i umjetnom svjetlu.","Sačuvaj ostatak materijala, oznake serija i fotografije dogovorenih priključaka."],materials:["Rezervna podna obloga","Oznake nijansi","Zapisnik završnog pregleda"],verify:["Izvedene zone rade kako je dogovoreno i priključci su dostupni."]},
  ],
 },
};
export function parseInspirationPlan(value:unknown):PlanInput|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const fields=value as Record<string,unknown>;
 if(Object.keys(fields).length!==2||!Object.hasOwn(fields,"room")||!Object.hasOwn(fields,"scope"))return null;
 const {room,scope}=fields;
 if(typeof room!=="string"||!Object.hasOwn(rooms,room)||(scope!=="refresh"&&scope!=="renovation"))return null;
 return {room:room as Room,scope};
}
export function buildInspirationPlan({room,scope}:PlanInput){
 return {status:"ready" as const,room,scope,title:rooms[room]+" · "+(scope==="refresh"?"osvježenje":"adaptacija"),phases:plans[room][scope],
   note:"Opći plan za pripremu razgovora s izvođačem. Nije tehnički projekt, troškovnik ni jamstvo roka. Za instalacije, vlagu ili konstrukciju traži pregled odgovarajućeg stručnjaka."};
}
