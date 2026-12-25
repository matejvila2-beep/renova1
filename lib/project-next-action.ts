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
    if(s.sentQuotes>0 && s.status==="open")return {label:"Ponude",title:s.sentQuotes===1?"Jedna ponuda čeka odluku":"Ponude čekaju odluku",description:"Prije odluke usporedi stavke, ukupnu cijenu i uvjete radova.",target:"#ponude",action:"Pregledaj ponude"};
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
  if(s.status==="open"&&!s.ownQuoteStatus)return {label:"Otvoreni projekt",title:"Odgovara li ti ovaj posao?",description:"Provjeri opis i sastavi ponudu ili zasebno iskaži interes.",target:"#sastavi-ponudu",action:"Sastavi ponudu"};
  return null;
}
