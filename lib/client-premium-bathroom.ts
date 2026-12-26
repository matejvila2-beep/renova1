export function buildPremiumBathroomPlan(budgetInput: unknown) {
 if (typeof budgetInput !== "string" || !/^\d{1,7}(?:[.,]\d{1,2})?$/.test(budgetInput.trim())) return null;
 const [euros, fraction=""] = budgetInput.trim().replace(",",".").split(".");
 const cents = Number(euros)*100 + Number(fraction.padEnd(2,"0"));
 if (!Number.isSafeInteger(cents) || cents<10000 || cents>100000000) return null;
 const phases = [
  {phase:"Priprema i demontaža", allocation:15, materials:"Zaštitna folija, vreće ili spremnik za otpad", measure:"Površina podova i zidova; dogovori odvoz"},
  {phase:"Instalacije", allocation:25, materials:"Cijevi, ventili, odvodi i elektrooprema prema projektu", measure:"Pozicije dovoda, odvoda, utičnica i ventilacije"},
  {phase:"Hidroizolacija i keramika", allocation:30, materials:"Hidroizolacija, traka, pločice, ljepilo i fugirna masa", measure:"Neto m² zidova i poda, rezovi i mokre zone"},
  {phase:"Montaža i završetak", allocation:20, materials:"Sanitarije, armatura, silikon i završne letvice", measure:"Dimenzije sanitarija, vrata i servisni pristup"}
 ];
 const items=phases.map(p=>({...p,amountCents:Math.floor(cents*p.allocation/100)}));
 const reserve=cents-items.reduce((x,p)=>x+p.amountCents,0);
 return {items:[...items,{phase:"Rezerva",allocation:10,materials:"Ne kupuj unaprijed za nepoznate stavke.",measure:"Provjeri stanje podloge i skrivene instalacije.",amountCents:reserve}],cents};
}

export type PremiumBathroomPlan = NonNullable<ReturnType<typeof buildPremiumBathroomPlan>>;
export function premiumPlanCsv(plan: PremiumBathroomPlan) {
 const cell=(value:string)=>'"'+value.replace(/"/g,'""')+'"';
 const amount=(cents:number)=>(cents/100).toFixed(2).replace(".",",");
 const rows=[["Faza","Za planiranje (EUR)","Materijali za provjeru","Mjere i provjere"],
  ...plan.items.map(r=>[r.phase,amount(r.amountCents),r.materials,r.measure]),
  ["Ukupni uneseni budžet",amount(plan.cents),"Ovo je raspodjela unesenog budžeta, ne tržišna procjena ni ponuda.",""]];
 return "\uFEFF"+rows.map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n";
}
