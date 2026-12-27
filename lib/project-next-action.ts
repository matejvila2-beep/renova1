type ProjectState = {
  status?: string;
  role?: string;
  isOwner: boolean;
  isMember: boolean;
  quoteCount: number;
  sentQuotes: number;
  acceptedQuote: boolean;
  ownQuoteStatus?: string;
  ownInterestStatus?: string;
  pendingInterests: number;
  hasReview: boolean;
};
type NextAction={label:string;title:string;description:string;target?:string;action?:string};

export function getProjectNextAction(s:ProjectState):NextAction|null {
  if(s.status==="cancelled") return {label:"Zatvoreno",title:"Projekt je otkazan",description:"Postojeći podaci ostaju dostupni za pregled."};
  if(s.status==="completed"){
    if(s.isOwner&&s.acceptedQuote&&!s.hasReview)return {label:"Završetak",title:"Projekt je dovršen",description:"Ako želiš, ostavi recenziju izvođaču.",target:"#zavrsetak",action:"Otvori recenziju"};
    return {label:"Završetak",title:"Projekt je dovršen",description:"Sačuvani zadaci i napredak ostaju dostupni za pregled.",target:"#plan-radova",action:"Pregledaj zadatke"};
  }
  if(s.isOwner){
    if(s.acceptedQuote||s.status==="in_progress")return {label:"Radovi",title:s.status==="in_progress"?"Prati dogovorene radove":"Odabran je izvođač",description:"Otvori zadatke i rokove. Ako posao stvarno završi, potvrdu dovršetka pronaći ćeš niže.",target:"#plan-radova",action:"Otvori plan radova"};
    if(s.sentQuotes>0 && (s.status==="open"||s.status==="quoted"))return {label:"Ponude",title:s.sentQuotes===1?"Jedna ponuda čeka odluku":"Ponude čekaju odluku",description:s.sentQuotes===1?"Provjeri što je uključeno, ukupnu cijenu, rok i jamstvo prije odluke.":"Usporedi opseg, ukupnu cijenu i uvjete. Najniži iznos ne znači da su uključeni isti radovi.",target:"#ponude",action:s.sentQuotes===1?"Pregledaj ponudu":"Usporedi ponude"};
    if(s.pendingInterests>0 && s.status==="open")return {label:"Interes izvođača",title:"Izvođači su iskazali interes",description:"Pregledaj njihove prijedloge. Iskaz interesa nije ponuda.",target:"#interesi",action:"Pregledaj iskaze interesa"};
    if(s.quoteCount>0)return {label:"Ponude",title:"Pregled ponuda",description:"Ovdje možeš pregledati ponude spremljene u projektu.",target:"#ponude",action:"Otvori ponude"};
    if(s.status==="open")return {label:"Projekt otvoren",title:"Još nema pristiglih ponuda",description:"Možeš pregledati opis i uvjete projekta ili ručno dodati ponudu koju već imaš.",target:"#ponude",action:"Otvori pregled ponuda"};
    return null;
  }
  if(s.role!=="contractor")return null;
  if(s.ownQuoteStatus==="accepted")return {label:"Odabran izvođač",title:"Klijent je prihvatio tvoju ponudu",description:"Dogovorene zadatke i napredak možeš pregledati na projektu.",target:"#plan-radova",action:"Otvori plan radova"};
  if(s.ownQuoteStatus==="sent")return {label:"Ponuda",title:"Tvoja ponuda čeka odluku",description:"Možeš pregledati spremljenu ponudu. Prihvaćanje će biti vidljivo u statusu.",target:"#moja-ponuda",action:"Otvori svoju ponudu"};
  if(s.ownQuoteStatus==="rejected")return {label:"Ponuda",title:"Tvoja ponuda nije prihvaćena",description:"Ponuda ostaje dostupna za pregled i ispis.",target:"#moja-ponuda",action:"Otvori svoju ponudu"};
  if(s.ownInterestStatus==="accepted"&&s.isMember)return {label:"Razgovor",title:"Možeš razgovarati s klijentom",description:"Klijent je prihvatio iskaz interesa. To nije prihvaćena ponuda.",target:"#razgovor",action:"Otvori razgovor"};
  if(s.ownInterestStatus==="pending"&&s.status==="open")return {label:"Iskaz interesa",title:"Tvoj interes čeka odluku",description:"Ako želiš poslati formalnu ponudu, možeš je sastaviti zasebno.",target:"#sastavi-ponudu",action:"Sastavi ponudu"};
  if((s.ownInterestStatus==="declined"||s.ownInterestStatus==="withdrawn")&&s.status==="open")return {label:"Iskaz interesa",title:s.ownInterestStatus==="declined"?"Tvoj iskaz interesa nije prihvaćen":"Tvoj iskaz interesa je povučen",description:"Ako želiš poslati formalnu ponudu, možeš je sastaviti zasebno.",target:"#sastavi-ponudu",action:"Sastavi ponudu"};
  if(s.status==="open"&&!s.ownQuoteStatus)return {label:"Otvoreni projekt",title:"Odgovara li ti ovaj posao?",description:"Provjeri opis i sastavi ponudu ili zasebno iskaži interes.",target:"#sastavi-ponudu",action:"Sastavi ponudu"};
  return null;
}

const quoteRuleMessages = new Map([
 ["RENOVA_QUOTE_MONTHLY_LIMIT","Dosegnut je mjesečni limit slanja. Ponuda nije poslana i unos ostaje u obrascu. Svoje stare ponude i poruke i dalje možeš otvoriti."],
 ["Za slanje ponude moraš se prijaviti.","Prijavi se ponovno prije spremanja ponude."],
 ["Ponudu može poslati samo registrirani izvođač.","Ponudu može spremiti samo račun izvođača."],
 ["Prije slanja ponude dovrši javni profil izvođača.","Dovrši javni profil izvođača prije spremanja ponude."],
 ["Ovaj projekt više ne prima ponude.","Projekt više nije otvoren za ponude. Osvježi prikaz."],
 ["Ukupni iznos ponude mora biti veći od 0 i manji od 100.000.000 €.","Provjeri ukupan iznos ponude: mora biti veći od 0 € i manji od 100.000.000 €."],
 ["Opis ponude može imati najviše 3.000 znakova.","Skrati opis ponude na najviše 3.000 znakova."],
 ["Ponuda mora sadržavati stavke radova ili materijala.","Dodaj barem jednu stavku radova ili materijala."],
 ["Ponuda mora sadržavati od 1 do 12 stavki.","Ponuda može sadržavati od 1 do 12 stavki."],
 ["Jedna ili više stavki ponude ima neispravne podatke.","Provjeri nazive, količine, jedinične cijene i PDV u stavkama."],
 ["Ukupni iznos ne odgovara zbroju stavki ponude.","Zbroj stavki ne odgovara ukupnom iznosu. Provjeri unesene cijene i količine."],
]);
export function isQuoteMonthlyLimit(error:unknown):boolean{
 if(typeof error!=="object"||error===null)return false;
 const {code,message}=error as {code?:unknown;message?:unknown};
 return code==="P0001"&&message==="RENOVA_QUOTE_MONTHLY_LIMIT";
}
export function getQuoteSaveError(error:unknown):string{
 const details=typeof error==="object"&&error!==null?error as {code?:unknown;message?:unknown}:null;
 const message=typeof details?.message==="string"?details.message:"";
 const known=quoteRuleMessages.get(message);
 if(known&&details?.code==="P0001")return known;
 if(details?.code==="23505")return "Ponuda ili dio podataka već postoji. Osvježi projekt prije ponovnog slanja.";
 if(details?.code==="42501")return "Ovaj račun nema pristup spremanju ponude za projekt.";
 return "Spremanje ponude nije potvrđeno. Provjeri „Moja ponuda” prije ponovnog slanja.";
}
