export const phaseScopes=[
 ["paint","Bojanje zidova"],["floor","Podovi"],["tile","Pločice"],["water","Vodovod i odvodnja"],
 ["electric","Struja i rasvjeta"],["kitchen","Kuhinjski elementi"],["sanitary","Sanitarije"],
 ["wet","Obnova mokre zone ili tuša"],["windows","Prozori i vrata"],["ceiling","Spušteni strop ili pregrade"],
] as const;
export type PhaseScope=typeof phaseScopes[number][0];
export type RenovationRoom="Stan"|"Kuća"|"Kupaonica"|"Kuhinja";
type Step={key:PhaseScope|"prep"|"finish"|"remove"|"wet-check",phase:string,title:string,weight:number};
const tasks:readonly Step[]=[
 {key:"prep",phase:"Priprema",title:"Izmjeri prostor, potvrdi opseg i zaštiti što ostaje",weight:1},
 {key:"remove",phase:"Rušenje",title:"Ukloni samo elemente i obloge koji se mijenjaju; dogovori odvoz",weight:2},
 {key:"water",phase:"Instalacije",title:"S vodoinstalaterom provjeri položaj dovoda i odvoda prije zatvaranja zidova",weight:3},
 {key:"electric",phase:"Instalacije",title:"S električarom potvrdi položaj priključaka i rasvjete prije završnih obloga",weight:3},
 {key:"windows",phase:"Stolarija",title:"Provjeri mjere otvora s izvođačem i dogovori ugradnju stolarije",weight:2},
 {key:"ceiling",phase:"Građevinski radovi",title:"Dogovori podlogu, pregrade ili strop nakon provjere instalacija",weight:2},
 {key:"wet-check",phase:"Podovi i keramika",title:"S izvođačem provjeri treba li obnoviti hidroizolaciju u zoni koja se otvara",weight:2},
 {key:"floor",phase:"Podovi i keramika",title:"Provjeri podlogu i kompatibilnost prije postavljanja novih podova",weight:3},
 {key:"tile",phase:"Podovi i keramika",title:"Potvrdi raspored pločica, podlogu i završne spojeve",weight:3},
 {key:"paint",phase:"Bojanje i završni radovi",title:"Pripremi zidove, potvrdi nijansu i dogovori bojanje",weight:2},
 {key:"kitchen",phase:"Namještaj i oprema",title:"Provjeri mjere i priključke prije montaže kuhinjskih elemenata",weight:2},
 {key:"sanitary",phase:"Namještaj i oprema",title:"Dogovori montažu sanitarija i provjeru rada s izvođačem",weight:2},
 {key:"finish",phase:"Ostalo",title:"Pregledaj izvedene radove, zabilježi nedostatke i potvrdi primopredaju",weight:1},
];
const removalScopes=new Set<PhaseScope>(["floor","tile","water","kitchen","sanitary","wet","windows"]);
const allowed=new Set<string>(phaseScopes.map(([key])=>key));
export function readPhaseInputs(value:unknown):{room:RenovationRoom;scope:PhaseScope[]}|null{
 if(!value||typeof value!=="object")return null;
 const {room,scope}=value as {room?:unknown;scope?:unknown};
 if(room!=="Stan"&&room!=="Kuća"&&room!=="Kupaonica"&&room!=="Kuhinja")return null;
 if(!Array.isArray(scope)||scope.length<1||scope.length>phaseScopes.length||
  scope.some(key=>typeof key!=="string"||!allowed.has(key))||new Set(scope).size!==scope.length)return null;
 return {room,scope:scope as PhaseScope[]};
}
export function buildRenovationPhases(input:{room:RenovationRoom;scope:readonly PhaseScope[]}):Step[]{
 const selected=new Set(input.scope);
 if(!selected.size)return [];
 const wet=selected.has("wet")||input.room==="Kupaonica"&&selected.has("tile");
 return tasks.filter(x=>x.key==="prep"||x.key==="finish"||
  (x.key==="remove"?[...selected].some(key=>removalScopes.has(key)):
  x.key==="wet-check"?wet:selected.has(x.key)));
}
// Model may only flag a priority from the scope the person picked. It cannot
// inject instructions, reorder dependencies, change costs or omit prerequisites.
export function readPhasePriority(value:unknown,input:{room:RenovationRoom;scope:readonly PhaseScope[]}):Step|null{
 if(!value||typeof value!=="object")return null;
 const key=(value as {priority?:unknown}).priority;
 if(typeof key!=="string")return null;
 return buildRenovationPhases(input).find(step=>step.key===key&&step.key!=="prep"&&step.key!=="finish")??null;
}
