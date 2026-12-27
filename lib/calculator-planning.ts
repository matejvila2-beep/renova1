export function foldCalculatorText(value: string) {
  return value.toLocaleLowerCase("hr").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
}

export function matchesCalculatorSearch(search: string, ...fields: string[]) {
  const searchable = foldCalculatorText(fields.join(" "));
  return foldCalculatorText(search.trim()).split(/\s+/).every(word => {
    if (searchable.includes(word)) return true;
    // Keep exact search first; tolerate a Croatian case ending on longer terms.
    return /^[a-z]{4,}[aeiou]$/.test(word) && searchable.includes(word.slice(0,-1));
  });
}

export function readCalculatorQuantity(value: string, unit: string): number | null {
  const input = value.trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(input)) return null;
  const amount = Number(input.replace(",", "."));
  if (amount < 0.01 || amount > 1_000_000) return null;
  if (["kom", "zahvat", "uređaj"].includes(unit) && !Number.isInteger(amount)) return null;
  return amount;
}

export function calculatorLineCents(unitPrice: number, quantity: number) {
  return Math.round((Math.round(unitPrice * 100) * Math.round(quantity * 100)) / 100);
}

export const timingPresets = {
  "bath-standard": {
    label: "Kompletna kupaonica · isti raspored",
    calendarDays: [14, 28],
    scope: "Kupaonica od 4 do 6 m² tlocrta, isti raspored sanitarija, bez novog klasičnog estriha ili skrivenih oštećenja.",
    phase: "Zaštita i demontaža",
    phasePreview: "Prije prvog dana dogovori zaštitu hodnika, što se skida i tko iznosi i odvozi šutu.",
  },
  "bath-complex": {
    label: "Zahtjevna kupaonica · promjena rasporeda",
    calendarDays: [21, 35],
    scope: "Kupaonica od 4 do 6 m² tlocrta uz premještanje instalacija ili zahtjevnije obloge. Ne uključuje sanaciju vlage, konstrukcijske zahvate ni čekanje materijala.",
    phase: "Izmjera i provjera instalacija",
    phasePreview: "Prije rušenja potvrdi izvedivost novog rasporeda i što se mijenja od dovoda, odvoda i struje.",
  },
  "tile-ready": {
    label: "Samo pločice · podloga je spremna",
    calendarDays: [5, 10],
    scope: "Zidne i podne pločice u kupaonici od 4 do 6 m² tlocrta. Podloga je ravna, suha i već hidroizolirana; bez uklanjanja starih pločica.",
    phase: "Provjera podloge i rasporeda pločica",
    phasePreview: "Prije lijepljenja potvrdi da je podloga spremna te dogovori rezove, rubove i položaj fuga.",
  },
} as const;

export type TimingPreset = keyof typeof timingPresets;

export function estimateCalculatorTiming(preset: TimingPreset, area: string, hasUnknowns: boolean) {
  const squareMeters = readCalculatorQuantity(area, "m²");
  if (squareMeters === null) return {kind:"empty"} as const;
  if (hasUnknowns || squareMeters < 4 || squareMeters > 6) return {kind:"site-check"} as const;
  return {kind:"range", calendarDays:timingPresets[preset].calendarDays, squareMeters} as const;
}

export function estimateLaminateTiming(area: string, requiresPrep: boolean, acclimated: boolean) {
  const size = readCalculatorQuantity(area, "m²");
  if (size === null) return {kind:"empty"} as const;
  if (requiresPrep || size < 20 || size > 30) return {kind:"site-check"} as const;
  return {kind:"range",workdays:[1, 2],acclimationHours:acclimated?0:48} as const;
}

export function estimatePaintTiming(area: string, requiresPrep: boolean) {
  const size = readCalculatorQuantity(area, "m²");
  if (size === null) return {kind:"empty"} as const;
  if (requiresPrep || size > 20) return {kind:"site-check"} as const;
  return {kind:"range",workdays:[1, 2]} as const;
}


// This only checks for a note. It never interprets "included", "excluded" or an amount.
export function hasCatalogTaxNote(row:{
 scope?:string|null;includes?:readonly string[]|null;excludes?:readonly string[]|null;
}):boolean{
 return [row.scope??"",...(row.includes??[]),...(row.excludes??[])]
  .some(value=>/\b(?:pdv|vat)\b/i.test(value));
}
