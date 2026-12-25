export const PILOT_ID = "osijek-kupaonica";

export const PILOT_EXTRAS = [
  ["layout", "Promjena rasporeda sanitarija"],
  ["walk-in", "Walk-in tuš umjesto kade"],
  ["ventilation", "Dorada ventilacije"],
  ["access", "Lakši pristup tušu"],
] as const;

export const PILOT_TIMING = [
  ["flex", "Termin je fleksibilan"],
  ["month", "U idućih mjesec dana"],
  ["quarter", "Za 1–3 mjeseca"],
  ["later", "Za više od 3 mjeseca"],
] as const;

export function parsePilotBrief(params: Pick<URLSearchParams, "get">) {
  if (params.get("pilot") !== PILOT_ID) return null;
  const rawArea = params.get("area")?.trim().replace(",", ".") ?? "";
  const number = /^\d{1,2}(?:\.\d)?$/.test(rawArea) ? Number(rawArea) : NaN;
  const area = number >= 1 && number <= 50 ? String(number) : "";
  const chosen = new Set((params.get("extra") ?? "").split(",").slice(0, 8));
  const extras = PILOT_EXTRAS.filter(([key]) => chosen.has(key)).map(([, label]) => label);
  const timing = PILOT_TIMING.find(([key]) => key === params.get("start"))?.[1] ?? PILOT_TIMING[0][1];
  return { area, extras, timing };
}

export function formatPilotBrief(brief: NonNullable<ReturnType<typeof parsePilotBrief>>) {
  return [
    "Cjelovita adaptacija kupaonice · Osijek",
    brief.area ? "Površina poda: " + brief.area.replace(".", ",") + " m²." : "Površina poda: naknadno unosim.",
    "Željeni početak: " + brief.timing + ".",
    brief.extras.length ? "Dodatne želje: " + brief.extras.join(", ") + "." : "",
    "Molim odvojeno navesti: demontažu i odvoz, instalacije, hidroizolaciju, keramiku, montažu sanitarija te rad i materijal.",
    "Molim navesti je li PDV uključen, što cijena ne pokriva, okvirni početak i trajanje radova."
  ].filter(Boolean).join("\n");
}
