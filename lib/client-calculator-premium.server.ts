import "server-only";

// Server-only calculation. This module is never imported by a page or public client component.
const SOURCE_REGION="Osijek";
export const PREMIUM_ITEMS=["Skidanje starih pločica – samo rad","Hidroizolacija kupaonice – rad i materijal","Polaganje podnih pločica – samo rad"] as const;
type SourceItem=typeof PREMIUM_ITEMS[number];
type Preset="bath-standard"|"bath-complex"|"tile-ready";
export type PremiumInput={preset:Preset;areaM2:number;format:"json"|"csv"};
export type Benchmark={item_name:string;region:string;unit:string;scope:string;source_url:string;observed_on:string;valid_until:string|null;price_min_eur:number|string;price_max_eur:number|string|null;price_is_floor:boolean};
type PlanLine={label:string; pricedItem?:SourceItem;unit?:string};
type Phase={id:string;title:string;scope:string;checks:string[];wait:string|null;lines:PlanLine[]};
const demolition:Phase={id:"removal",title:"Demontaža i odvoz",scope:"U procjenu skidanja ulazi samo navedena podna površina; zidovi, sanitarije i šuta nisu obuhvaćeni.",checks:["Zatraži zaseban iznos za demontažu sanitarija, zaštitu hodnika i odvoz šute.","Provjeri tko plaća vreće, kontejner ili pristojbe."],wait:"Prije radova dogovori isključenje vode i struje te pristup zgradi.",lines:[{label:"Skidanje postojećih podnih pločica (rad)",pricedItem:PREMIUM_ITEMS[0]},{label:"Zidne obloge, sanitarije i odvoz šute"}]};
const systems=(complex:boolean):Phase=>({id:"systems",title:complex?"Premještanje instalacija":"Provjera i obnova instalacija",scope:complex?"Promjena rasporeda sanitarija traži pregled vode, odvoda, ventilacije i elektrike na licu mjesta.":"Zadržava se raspored. Stanje postojećih cijevi i instalacija nije poznato bez pregleda.",checks:[complex?"U ponudi traži novu poziciju priključaka, izvedivost pada odvoda i obuhvat sanacije.":"Razdvoji provjeru postojećih priključaka od zamjene cijevi ili električarskih radova.","Traži konkretne stavke za rad, materijal, provjere i završno spajanje."],wait:"Instalacije se ispituju prije zatvaranja zidova ili poda prema uputi izvođača.",lines:[{label:"Vodovod, odvod, elektrika i ventilacija prema stvarnom opsegu"}]});
const waterproof:Phase={id:"waterproof",title:"Podloga i hidroizolacija",scope:"Izračun je samo ilustrativan za unesenu površinu poda. Zidovi, tuš detalji i sanacija podloge nisu uračunati.",checks:["Provjeri obuhvaća li iznos trake, kutove i prodore u tušu.","Traži razdvajanje izravnavanja podloge od vodonepropusnog sloja."],wait:"Vrijeme vezanja i ponovnog premazivanja ovisi o tehničkom listu sustava i uvjetima na gradilištu.",lines:[{label:"Hidroizolacija podne površine (rad i materijal)",pricedItem:PREMIUM_ITEMS[1]},{label:"Sanacija podloge i detalji mokrih zona"}]};
const tiles:Phase={id:"tiles",title:"Polaganje podnih pločica",scope:"Procjena rada samo za unesenu podnu površinu; ne računa zidne pločice, dobavu pločica ili prilagodbu podloge.",checks:["Provjeri uključuje li ugovorena stavka rezanje, fugiranje, ljepilo i završne profile.","Dogovori format pločica i tko snosi otpad i dodatne komade."],wait:"Podloga mora biti spremna za oblaganje; poštuj upute o vezanju ljepila i fuge.",lines:[{label:"Polaganje podne keramike (samo rad)",pricedItem:PREMIUM_ITEMS[2]},{label:"Pločice, ljepilo, profili i poseban format ako nisu uključeni"}]};
const finish:Phase={id:"finish",title:"Sanitarije i primopredaja",scope:"Montaža i oprema se zasebno dogovaraju. Ova faza nema pouzdan iznos bez popisa uređaja.",checks:["Usporedi popis uređaja, tko ih dobavlja i što ulazi u montažu.","Prije prihvaćanja traži konačan iznos za plaćanje, PDV, jamstvo i pisani postupak za dodatne radove."],wait:"Primopredaja nakon provjere vode, odvoda, brtvljenja i dogovorenih završnih radova.",lines:[{label:"Sanitarije, montaža i primopredaja prema ponudi"}]};
const verifySurface:Phase={id:"verify-floor",title:"Provjera postojeće podloge",scope:"Pretpostavka je da je pod pripremljen za polaganje. Ako pregled pokaže drukčije, priprema je dodatna stavka.",checks:["Neka izvođač potvrdi ravnost, visinu praga i dopušteno stanje podloge.","Ako nedostaje hidroizolacija ili treba skidati postojeću oblogu, traži zasebnu ponudu."],wait:"Ne počinjati polaganje prije provjere stanja, suhoće i pripreme podloge.",lines:[{label:"Dodatna priprema ako je potrebna"}]};
const presets:Record<Preset,Phase[]>={"bath-standard":[demolition,systems(false),waterproof,tiles,finish],"bath-complex":[demolition,systems(true),waterproof,tiles,finish],"tile-ready":[verifySurface,tiles]};
export function parsePremiumInput(value:unknown):PremiumInput|null{
 const data=value as Partial<PremiumInput>|null;
 if(!data||typeof data!=="object"||!["bath-standard","bath-complex","tile-ready"].includes(data.preset??"")||
    typeof data.areaM2!=="number"||!Number.isFinite(data.areaM2)||data.areaM2<4||data.areaM2>6||
    Math.abs(data.areaM2*100-Math.round(data.areaM2*100))>1e-8||
    (data.format!==undefined&&data.format!=="json"&&data.format!=="csv"))return null;
 return {preset:data.preset as Preset,areaM2:data.areaM2,format:data.format??"json"};
}
const money=(value:number)=>Math.round(value*100)/100;
function rate(value:number|string|null):number|null{
 if(typeof value!=="number"&&(typeof value!=="string"||!/^(?:\d+)(?:\.\d+)?$/.test(value)))return null;
 const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=100000?n:null;
}
function priced(row:Benchmark,day:string){
 if(row.region!==SOURCE_REGION||row.unit!=="m²"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(row.observed_on)||row.observed_on>day||
   (row.valid_until!==null&&row.valid_until<day))return null;
 let url:URL;try{url=new URL(row.source_url);}catch{return null;}
 if(url.protocol!=="https:"||url.username||url.password)return null;
 const lo=rate(row.price_min_eur),hi=rate(row.price_max_eur);
 if(lo===null||typeof row.price_is_floor!=="boolean"||(!row.price_is_floor&&(hi===null||hi<lo)))return null;
 return {lo,hi:row.price_is_floor?null:hi,url:url.href};
}
export function buildPremiumEstimate(input:PremiumInput,rows:Benchmark[],day:string){
 const phases=presets[input.preset].map(phase=>{
  const lines=phase.lines.map(line=>{
   const match=line.pricedItem?rows.find(row=>row.item_name===line.pricedItem&&priced(row,day)!==null):undefined;
   const source=match?priced(match,day):null;
   return {label:line.label,unit:line.pricedItem?"m²":null,quantity:line.pricedItem?input.areaM2:null,
    minEur:source?money(source.lo*input.areaM2):null,maxEur:source?.hi!=null?money(source.hi*input.areaM2):null,
    sourceUrl:source?.url??null,observedOn:source?match?.observed_on??null:null,sourceRegion:source?SOURCE_REGION:null,
    sourceScope:source?match?.scope??null:null};
  });
  return {id:phase.id,title:phase.title,scope:phase.scope,checks:phase.checks,wait:phase.wait,
    requiresQuote:lines.some(line=>line.minEur===null||line.maxEur===null),lines};
 });
 const lines=phases.flatMap(phase=>phase.lines);
 const hasUnpriced=lines.some(line=>line.minEur===null||line.maxEur===null);
 const known=lines.filter(line=>line.minEur!==null);
 return {status:"ready" as const,preset:input.preset,areaM2:input.areaM2,referenceRegion:SOURCE_REGION,phases,totals:{
  minEur:known.length?money(known.reduce((sum,line)=>sum+(line.minEur??0),0)):null,
  maxEur:!hasUnpriced?money(lines.reduce((sum,line)=>sum+(line.maxEur??0),0)):null,
  hasUnpriced},notice:"Zbroj prikazanih iznosa je djelomični orijentir iz objavljenih izvora za Osijek, ne ukupna cijena renovacije. PDV i preklapanje radova provjeri u stvarnoj ponudi."};
}
export function exportPremiumEstimate(report:ReturnType<typeof buildPremiumEstimate>){
 const cell=(value:unknown)=>{
  const raw=String(value??"");const safe=/^[\s]*[=+@\-]/.test(raw)?"'"+raw:raw;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 const lines=[["Faza","Stavka","Količina","Jedinica","Donji iznos EUR","Gornji iznos EUR","Područje izvora","Datum izvora","Izvor","Obuhvat","Provjeri u ponudi","Pričekaj / preduvjet"],
  ...report.phases.flatMap(phase=>phase.lines.map(line=>[phase.title,line.label,line.quantity,line.unit,line.minEur,line.maxEur,line.sourceRegion,line.observedOn,line.sourceUrl,line.sourceScope??phase.scope,phase.checks.join(" "),phase.wait])),
  ["Napomena",report.notice]];
 return "\uFEFF"+lines.map(row=>row.map(cell).join(";")).join("\r\n");
}
