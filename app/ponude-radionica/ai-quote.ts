export const trades={
 keramika:"Keramika", bojanje:"Bojanje", podovi:"Podovi", instalacije:"Instalacije", ostalo:"Ostali radovi",
} as const;
export type Trade=keyof typeof trades;
const materials={confirmed:"Nabava materijala dogovorena je sa strankom kako je navedeno po stavkama.",open:"Prije prihvaćanja dogovoriti tko nabavlja materijal za pojedinu stavku."} as const;
type Materials=keyof typeof materials;
export const checks={
 protection:"Potvrditi zaštitu prostora i tko snosi trošak čišćenja.",
 disposal:"Potvrditi uključuje li ponuda odvoz i zbrinjavanje otpada.",
 start:"Zasebno dogovoriti termin početka i očekivano trajanje.",
 substrate:"Pregledati stanje podloge prije početka radova.",
 tile_supplies:"Navesti ulaze li u ponudu pločice, ljepilo, fuge i rubni profili.",
 paint_prep:"Precizirati pripremu zidova, broj slojeva i zaštitu namještaja.",
 floor_finish:"Potvrditi prijelazne profile, lajsne i pripremu podloge.",
 existing_connections:"Dogovoriti pregled postojećih priključaka prije konačne ponude.",
} as const;
type Check=keyof typeof checks;
export const options:Record<Trade,readonly Check[]>={
 keramika:["tile_supplies","substrate","disposal","protection","start"],
 bojanje:["paint_prep","substrate","protection","disposal","start"],
 podovi:["floor_finish","substrate","disposal","protection","start"],
 instalacije:["existing_connections","disposal","protection","start"],
 ostalo:["protection","disposal","start"]
};
export type DraftInput={trade:Trade;materials:Materials};
export function readDraftInput(raw:unknown):DraftInput|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(Object.keys(x).sort().join()!=="materials,trade"||typeof x.trade!=="string"||!Object.hasOwn(trades,x.trade)||typeof x.materials!=="string"||!Object.hasOwn(materials,x.materials))return null;
 return {trade:x.trade as Trade,materials:x.materials as Materials};
}
export function readDraftSelection(raw:unknown,input:DraftInput):Check[]|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>, ids=x.checks;
 if(Object.keys(x).join()!=="checks"||!Array.isArray(ids)||ids.length!==2||new Set(ids).size!==2||
   !ids.every(id=>typeof id==="string"&&options[input.trade].includes(id as Check)))return null;
 return ids as Check[];
}
export function formatDraft(input:DraftInput,chosen:Check[]):string{
 return ["Ponuda obuhvaća radove i količine navedene u troškovniku.",materials[input.materials],"Za potvrdu prije prihvaćanja:",...chosen.map(id=>"• "+checks[id])].join("\n");
}
