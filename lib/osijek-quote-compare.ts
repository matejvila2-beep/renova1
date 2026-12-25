export const QUOTE_ITEMS = [
  ["demolition","Demontaža i odvoz"],
  ["plumbing","Voda i odvod"],
  ["electric","Struja i ventilacija"],
  ["waterproof","Hidroizolacija"],
  ["tiles","Keramika"],
  ["fixtures","Montaža sanitarija"],
] as const;
export type RowKey = typeof QUOTE_ITEMS[number][0];
export type ScopeStatus = "" | "yes" | "no" | "unknown";
export type QuoteRow = { status: ScopeStatus; amount: string };
export type QuoteRows = Record<RowKey, QuoteRow>;
export type VatBasis = "" | "included" | "excluded";
export type Quote = { vat: VatBasis; rows: QuoteRows };
export function blankQuote(): Quote {
  return { vat: "", rows: Object.fromEntries(QUOTE_ITEMS.map(([k]) => [k, { status: "", amount: "" }])) as QuoteRows };
}
export function toCents(value: string) {
  const clean = value.trim().replace(",", ".");
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(clean)) return null;
  const [whole, fraction = ""] = clean.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function summarize(a: Quote, b: Quote) {
  const common = QUOTE_ITEMS.filter(([k]) => a.rows[k].status === "yes" && b.rows[k].status === "yes" &&
    toCents(a.rows[k].amount) !== null && toCents(b.rows[k].amount) !== null);
  const aCommon = common.reduce((t,[k]) => t + (toCents(a.rows[k].amount) ?? 0), 0);
  const bCommon = common.reduce((t,[k]) => t + (toCents(b.rows[k].amount) ?? 0), 0);
  const followUps = QUOTE_ITEMS.filter(([k]) => [a.rows[k], b.rows[k]].some(r => r.status === "" || r.status === "unknown" || (r.status === "yes" && toCents(r.amount) === null)));
  const excluded = QUOTE_ITEMS.filter(([k]) => a.rows[k].status === "no" || b.rows[k].status === "no");
  return { common, aCommon, bCommon, followUps, excluded, vatMatches: a.vat !== "" && a.vat === b.vat };
}
