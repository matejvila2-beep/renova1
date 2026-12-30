// Only catalog observations verified in the public Osijek/national calculator.
// Public payload uses RENOVA scope IDs, never benchmark or supplier IDs.
export const OSIJEK_SCOPE_PATH = "/pilot/osijek-kupaonica";
const definitions = [
  ["hydro-bands", "Hidroizolacija u dva sloja s trakama", "60d2240d-e546-4205-b840-72ef801df384"],
  ["demo-no-disposal", "Skidanje stare keramike bez odvoza", "caf918b7-220d-42a2-8378-0fd79848c2a4"],
  ["demo-labor", "Skidanje starih pločica", "73f11442-4c3d-46cd-9b75-007adecbe1ba"],
  ["floor-labor", "Polaganje podnih pločica (rad)", "f09aa619-530b-4d8e-b523-4723d482b409","local-osijek-floor-labor"],
  ["floor-full", "Polaganje podnih pločica (rad i materijal)", "69ed9a19-1d5a-4f62-b1be-a7168f5acb6c"],
  ["wall-labor", "Polaganje zidnih pločica (rad)", "ed0abdd9-2f79-4348-8671-681249cab810"],
  ["wall-full", "Polaganje zidnih pločica (rad i materijal)", "b7328b22-586f-4f9b-962a-c8d97c8f05df"],
  ["hydro-labor", "Hidroizolacija kupaonice (rad)", "cde091f7-6e1f-4a72-b20d-ac4507bb5b45"],
  ["hydro-full", "Hidroizolacija kupaonice (rad i materijal)", "bd1d0c9b-cd21-451a-a21b-2857394b8a98"],
  ["tile-standard", "Postavljanje standardnih pločica", "4b503636-67eb-4347-b742-c7feef7ad545"],
  ["tile-lay-grout", "Postavljanje i fugiranje pločica", "3e89d92b-4e6b-450f-8f88-45b6d6631cb9", "e4050ab2-7ebe-48ac-8e7d-56738285c26a"],
] as const;
const maxLines = 12;
const maxEncodedLength = 450;
const squareMeters = "m²";
type WorkId = typeof definitions[number][0];
export type PilotScopeLine = { id: WorkId; label: string; quantity: number; unit: typeof squareMeters };
type EstimateInput = { benchmark: { id: string; unit: string; region: string }; quantity: number };

function parseQuantity(raw: string): number | null {
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 && n <= 250 ? n : null;
}

export function buildOsijekScopeHandoff(region: string, lines: EstimateInput[]) {
  if (region !== "Osijek") return null;
  const selected: string[] = [];
  for (const { benchmark, quantity } of lines) {
    if (selected.length >= maxLines) break;
    if (benchmark.unit !== squareMeters || !["Osijek","Hrvatska"].includes(benchmark.region) || parseQuantity(String(quantity)) === null) continue;
    const match = definitions.find(([, , ...catalog]) => catalog.some(id => id === benchmark.id));
    if (match) selected.push(match[0]+":"+quantity+":m2");
  }
  if (!selected.length) return null;
  const params = new URLSearchParams({ radovi: selected.join(",") });
  return { href: OSIJEK_SCOPE_PATH+"?"+params.toString()+"#slozi-upit", count: selected.length };
}

export function parseOsijekScopeHandoff(raw: string): PilotScopeLine[] {
  if (!raw || raw.length > maxEncodedLength) return [];
  const tokens = raw.split(",");
  if (tokens.length > maxLines) return [];
  return tokens.flatMap(token => {
    const parts = token.split(":");
    const [id, amount, unit] = parts;
    if (parts.length !== 3 || unit !== "m2") return [];
    const detail = definitions.find(([key]) => key === id);
    const quantity = parseQuantity(amount);
    return detail && quantity !== null ? [{ id: detail[0], label: detail[1], quantity, unit: squareMeters }] : [];
  });
}
