"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type SavedQuote = {
  id: string;
  file_name: string;
  total_eur: number;
  notes: string | null;
  assessment: string | null;
  created_at: string;
  file_path: string;
};
type Benchmark = {
  id: string;
  item_name: string;
  unit: string;
  region: string;
  price_min_eur: number;
  price_max_eur: number;
  scope: string | null;
  includes: string[] | null;
  excludes: string[] | null;
  source_name: string;
  source_url: string;
  observed_on: string;
  confidence: string;
  sample_count: number;
  price_is_floor: boolean;
};
type QuoteLine = { key: string; name: string; quantity: string; unit: string; total: string };
type Analysis = {
  summary?: string;
  document_total_eur?: number | null;
  extracted_lines?: Array<{ name: string; quantity: number | null; unit: string; unit_price_eur: number | null; line_total_eur: number | null; category?: string }>;
  included?: string[];
  excluded_or_unclear?: string[];
  risk_flags?: Array<{ level: "high" | "medium" | "low"; title: string; detail: string }>;
  questions_to_contractor?: string[];
  budget_comparison?: string;
  confidence?: "high" | "medium" | "low";
  confidence_note?: string;
  value_score?: {
    score: number;
    label: string;
    components: Array<{ name: string; score: number; max: number; reason: string }>;
    local_price_comparison: string;
    local_price_note: string;
  };
};
const normalize = (v: string) => v.toLocaleLowerCase("hr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const money = (n: number) => new Intl.NumberFormat("hr-HR", { style: "currency", currency: "EUR" }).format(n);
function readAnalysis(value: string | null): Analysis | null {
  if (!value || value === "pending") return null;
  try {
    const saved = JSON.parse(value);
    return saved?.analysis && typeof saved.analysis === "object" ? saved.analysis as Analysis : null;
  } catch {
    return null;
  }
}
function confidenceLabel(value?: string) {
  return value === "high" ? "visoka" : value === "medium" ? "srednja" : "niska";
}
export default function ExternalQuotePanel({ projectId, clientId, budgetEur, city }: { projectId: string; clientId: string; budgetEur: number | null; city: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [benchmarks, setBenchmarks] = useState<Benchmark[]>([]);
  const [lines, setLines] = useState<QuoteLine[]>([{ key: "line-1", name: "", quantity: "1", unit: "m²", total: "" }]);
  const [total, setTotal] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<SavedQuote[]>([]);
  const [busy, setBusy] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const db = createClient();
    const { data, error: loadError } = await db.from("external_quotes")
      .select("id,file_name,total_eur,notes,assessment,created_at,file_path")
      .eq("project_id", projectId).order("created_at", { ascending: false });
    if (loadError) throw loadError;
    setRows((data || []) as SavedQuote[]);
  }
  useEffect(() => {
    let active = true;
    const db = createClient();
    load().catch(e => { if (active) setError(e instanceof Error ? e.message : "Ne mogu učitati spremljene ponude."); });
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await db.from("price_benchmarks")
        .select("id,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,source_name,source_url,observed_on,confidence,sample_count,price_is_floor")
        .eq("is_active", true).or("valid_until.is.null,valid_until.gte." + today);
      if (active) setBenchmarks((data || []) as Benchmark[]);
    })();
    return () => { active = false; };
  }, [projectId]);

  function updateLine(key: string, field: keyof QuoteLine, value: string) {
    setLines(current => current.map(line => line.key === key ? { ...line, [field]: value } : line));
  }
  function assessLine(line: QuoteLine) {
    const qty = Number(line.quantity), amount = Number(line.total), unitPrice = amount / qty;
    if (!line.name.trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(amount) || amount <= 0) return null;
    const exact = normalize(line.name);
    const local = benchmarks.filter(b => normalize(b.region) === normalize(city) && normalize(b.item_name) === exact && normalize(b.unit) === normalize(line.unit));
    const national = benchmarks.filter(b => normalize(b.region) === "hrvatska" && normalize(b.item_name) === exact && normalize(b.unit) === normalize(line.unit));
    const match = local.length === 1 ? local[0] : local.length > 1 ? null : national.length === 1 ? national[0] : null;
    const ambiguous = local.length > 1 || (!local.length && national.length > 1);
    const status = !match ? "no_data" : match.price_is_floor
      ? (unitPrice < Number(match.price_min_eur) ? "below_floor" : "at_or_above_floor")
      : unitPrice < Number(match.price_min_eur) ? "below"
      : unitPrice > Number(match.price_max_eur) ? "above" : "within";
    return { unitPrice, match, status, ambiguous };
  }

  async function runAnalysis(quoteId: string) {
    setAnalyzingId(quoteId);
    setError("");
    setMessage("RENOVA analizira dokument. To može potrajati do minute…");
    try {
      const db = createClient();
      const { data: { session } } = await db.auth.getSession();
      if (!session?.access_token) throw new Error("Sesija je istekla. Prijavi se ponovno.");
      const response = await fetch("/api/ai/review-external-quote", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ quoteId, city, projectBudget: budgetEur }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "AI analiza trenutačno nije dostupna.");
      setMessage("AI analiza ponude je gotova. Pregledaj izdvojene stavke, ocjenu transparentnosti i pitanja za izvođača.");
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI analiza nije uspjela.");
      setMessage("Ponuda je spremljena. Analizu možeš pokušati ponovno kad usluga bude dostupna.");
      return false;
    } finally {
      setAnalyzingId(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const amount = Number(total.replace(",", "."));
      if (!file) throw new Error("Dodaj PDF ili fotografiju ponude.");
      if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Podržani su PDF, JPG, PNG i WebP.");
      if (file.size < 1 || file.size > 15 * 1024 * 1024) throw new Error("Datoteka mora biti manja od 15 MB.");
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) throw new Error("Unesi valjan ukupan iznos ponude.");
      const db = createClient();
      const path = clientId + "/" + projectId + "/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const { error: uploadError } = await db.storage.from("external-quotes").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data: saved, error: insertError } = await db.from("external_quotes").insert({
        project_id: projectId, client_id: clientId, file_path: path, file_name: file.name.slice(0, 255),
        mime_type: file.type, total_eur: Number(amount.toFixed(2)), notes: notes.trim() || null, assessment: "pending",
      }).select("id").single();
      if (insertError || !saved) {
        await db.storage.from("external-quotes").remove([path]);
        throw insertError || new Error("Ponudu nije moguće spremiti.");
      }
      setFile(null); setTotal(""); setNotes("");
      await load();
      setMessage("Ponuda je spremljena. Pokrećem AI analizu…");
      await runAnalysis(saved.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ne mogu spremiti ponudu.");
    } finally {
      setBusy(false);
    }
  }

  async function openFile(path: string) {
    const db = createClient();
    const { data, error: signedError } = await db.storage.from("external-quotes").createSignedUrl(path, 300);
    if (signedError || !data?.signedUrl) { setError(signedError?.message || "Ne mogu otvoriti datoteku."); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  function exportAnalysisPdf(row: SavedQuote, analysis: Analysis) {
    const popup = window.open("", "_blank");
    if (!popup) {
      setError("Preglednik je blokirao izvještaj. Dopusti skočne prozore za ovu stranicu i pokušaj ponovno.");
      return;
    }
    const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[char] as string));
    const list = (items?: string[]) => items?.length ? items.map(item => "<li>" + esc(item) + "</li>").join("") : "<li>Nije navedeno.</li>";
    const lines = analysis.extracted_lines?.length
      ? analysis.extracted_lines.map(line => "<tr><td>" + esc(line.name) + "</td><td>" + esc(line.quantity ?? "—") + " " + esc(line.unit) + "</td><td>" + esc(line.unit_price_eur == null ? "—" : money(line.unit_price_eur)) + "</td><td>" + esc(line.line_total_eur == null ? "—" : money(line.line_total_eur)) + "</td></tr>").join("")
      : "<tr><td colspan='4'>Nije moguće izdvojiti čitljive stavke.</td></tr>";
    const risks = analysis.risk_flags?.length
      ? analysis.risk_flags.map(flag => "<li><strong>" + esc(flag.level === "high" ? "Visok" : flag.level === "medium" ? "Srednji" : "Nizak") + " prioritet — " + esc(flag.title) + ":</strong> " + esc(flag.detail) + "</li>").join("")
      : "<li>Nisu izdvojena posebna upozorenja.</li>";
    const components = analysis.value_score?.components?.map(part =>
      "<li><strong>" + esc(part.name) + ":</strong> " + esc(part.score) + "/" + esc(part.max) + " — " + esc(part.reason) + "</li>"
    ).join("") || "";
    const html = `<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RENOVA analiza ponude</title><style>
      *{box-sizing:border-box}body{font:13px Arial,sans-serif;color:#202522;margin:34px;line-height:1.55}.top{display:flex;justify-content:space-between;border-bottom:3px solid #234b3b;padding-bottom:16px}.brand{font-size:27px;font-weight:800;color:#234b3b}.brand span{color:#8ba83d}.muted{color:#66716b}.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0}.card{background:#f4f6f2;border-radius:9px;padding:13px}h1{font-size:23px;margin:24px 0 5px}h2{font-size:16px;margin:22px 0 8px;color:#234b3b}ul{padding-left:20px}li{margin:5px 0}table{width:100%;border-collapse:collapse;font-size:11px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #e1e7e0}th{background:#f1f4ef}.score{background:#203d31;color:white;border-radius:10px;padding:15px;margin:12px 0}.score strong{font-size:25px}.foot{margin-top:30px;padding-top:12px;border-top:1px solid #ddd;font-size:10px;color:#66716b}@media print{body{margin:16mm}.card,.score,th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head><body>
      <div class="top"><div><div class="brand">RENOVA<span>.</span></div><div class="muted">Neovisni pregled ponude za renovaciju</div></div><div style="text-align:right"><strong>${esc(new Date(row.created_at).toLocaleDateString("hr-HR"))}</strong><div class="muted">Dokument: ${esc(row.file_name)}</div></div></div>
      <h1>Analiza izvođačke ponude</h1><p class="muted">Projekt: ${esc(projectId)} · Lokacija: ${esc(city)}</p>
      <div class="meta"><div class="card"><div class="muted">Ukupna cijena unesena uz dokument</div><strong>${esc(money(Number(row.total_eur)))}</strong></div><div class="card"><div class="muted">Pouzdanost čitanja dokumenta</div><strong>${esc(confidenceLabel(analysis.confidence))}</strong><div class="muted">${esc(analysis.confidence_note || "")}</div></div></div>
      <h2>Sažetak</h2><p>${esc(analysis.summary || "Sažetak nije dostupan.")}</p>
      ${analysis.value_score ? `<div class="score"><div>Ocjena transparentnosti ponude</div><strong>${esc(analysis.value_score.score)}/100</strong><div>${esc(analysis.value_score.label)}</div></div><p class="muted">Ocjena mjeri razrađenost i jasnoću dokumenta, a ne tržišnu povoljnost cijene.</p><ul>${components}</ul><p><strong>Lokalna tržišna usporedba:</strong> ${esc(analysis.value_score.local_price_note || "Nema dovoljno provjerenih lokalnih podataka.")}</p>` : ""}
      <h2>Izdvojene stavke</h2><table><thead><tr><th>Stavka</th><th>Količina</th><th>Jedinična cijena</th><th>Ukupno</th></tr></thead><tbody>${lines}</tbody></table>
      <h2>Što je uključeno</h2><ul>${list(analysis.included)}</ul>
      <h2>Nije navedeno ili je nejasno</h2><ul>${list(analysis.excluded_or_unclear)}</ul>
      <h2>Upozorenja</h2><ul>${risks}</ul>
      <h2>Pitanja za izvođača</h2><ul>${list(analysis.questions_to_contractor)}</ul>
      ${analysis.budget_comparison ? "<h2>Usporedba budžeta</h2><p>" + esc(analysis.budget_comparison) + "</p>" : ""}
      <div class="foot">Ovo je automatizirana, orijentacijska analiza sadržaja dokumenta. Ne predstavlja stručni nadzor, pravno ili porezno mišljenje niti potvrdu tržišne cijene. Prije prihvaćanja ponude provjeri podatke, opseg radova i uvjete izravno s izvođačem.<br>RENOVA · ${esc(new Date().toLocaleString("hr-HR"))}</div>
      <script>window.onload=()=>setTimeout(()=>window.print(),250);</script></body></html>`;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
  }

  function renderAnalysis(analysis: Analysis) {
    return <div className="notice" style={{ marginTop: 12 }}>
      <h4>RENOVA AI analiza</h4>
      {analysis.summary && <p>{analysis.summary}</p>}
      <p className="muted">Pouzdanost čitanja: {confidenceLabel(analysis.confidence)}. {analysis.confidence_note}</p>
      {analysis.value_score && <div style={{ marginTop: 12 }}>
        <h4>Ocjena transparentnosti ponude: {analysis.value_score.score}/100</h4>
        <p><strong>{analysis.value_score.label}</strong></p>
        <p className="muted">Ova ocjena mjeri koliko je ponuda jasno i potpuno razrađena — ne potvrđuje da je cijena tržišno povoljna.</p>
        {analysis.value_score.components?.map((part, i) => <p key={i}>• <strong>{part.name}:</strong> {part.score}/{part.max} — {part.reason}</p>)}
        <p><strong>Usporedba lokalne cijene:</strong> {analysis.value_score.local_price_note || "Nema dovoljno provjerenih lokalnih podataka za zaključak."}</p>
      </div>}
      {analysis.extracted_lines?.length ? <><h4>Izdvojene stavke</h4>{analysis.extracted_lines.map((line, i) => <p key={i}>• <strong>{line.name || "Nečitljiva stavka"}</strong> — {line.quantity ?? "?"} {line.unit || ""}; jedinično {line.unit_price_eur == null ? "nije navedeno" : money(line.unit_price_eur)}; ukupno {line.line_total_eur == null ? "nije navedeno" : money(line.line_total_eur)}</p>)}</> : null}
      {analysis.included?.length ? <><h4>Što je uključeno</h4>{analysis.included.map((item, i) => <p key={i}>• {item}</p>)}</> : null}
      {analysis.excluded_or_unclear?.length ? <><h4>Nije navedeno ili je nejasno</h4>{analysis.excluded_or_unclear.map((item, i) => <p key={i}>• {item}</p>)}</> : null}
      {analysis.risk_flags?.length ? <><h4>Upozorenja</h4>{analysis.risk_flags.map((flag, i) => <p key={i}>• <strong>{flag.level === "high" ? "Visok" : flag.level === "medium" ? "Srednji" : "Nizak"} prioritet — {flag.title}:</strong> {flag.detail}</p>)}</> : null}
      {analysis.questions_to_contractor?.length ? <><h4>Pitanja za izvođača</h4>{analysis.questions_to_contractor.map((q, i) => <p key={i}>• {q}</p>)}</> : null}
      {analysis.budget_comparison && <p><strong>Usporedba budžeta:</strong> {analysis.budget_comparison}</p>}
      <p className="muted">Analiza je orijentacijska. Provjeri izdvojene podatke s izvođačem; nije stručni nadzor ni potvrda tržišne cijene.</p>
    </div>;
  }

  return <section className="section">
    <h2>Usporedi ponudu koju si dobio izvan RENOVE</h2>
    <p className="muted">Učitaj PDF ili fotografiju ponude — ne mora biti izrađena u RENOVI. RENOVA će pokušati pročitati stavke, prepoznati nejasne troškove i pripremiti pitanja za izvođača. Usporedba s lokalnim tržišnim cijenama prikazuje se samo kad postoje provjereni usporedivi podaci.</p>
    <div className="panel">
      <form className="form" onSubmit={submit}>
        <div className="field"><label>PDF ili fotografija ponude (do 15 MB)</label><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} required /><small className="muted">{file?.name || "PDF, JPG, PNG ili WebP"}</small></div>
        <div className="field"><label>Ukupna cijena ponude (€)</label><input type="number" min="0.01" max="100000000" step="0.01" value={total} onChange={e => setTotal(e.target.value)} required /></div>
        <div className="field"><label>Napomena (neobavezno)</label><textarea rows={3} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Npr. uključuje materijal, odvoz šute, PDV…" /></div>
        <button disabled={busy || analyzingId !== null}>{busy ? "Spremam ponudu…" : "Spremi i analiziraj ponudu"}</button>
      </form>
      {message && <div className="notice" role="status">{message}</div>}
      {error && <div className="notice error" role="alert">{error}</div>}
      {budgetEur !== null && <div className="notice" style={{ marginTop: 12 }}>Budžet projekta: <strong>{money(budgetEur)}</strong>. Niža cijena sama po sebi ne znači bolju ponudu.</div>}
    </div>

    <div className="panel" style={{ marginTop: 16 }}>
      <h3>Usporedba stavki s referentnim cijenama</h3>
      <p className="muted">Uspoređujemo samo točno podudaranje naziva stavke i jedinice. Prednost imaju podaci za {city}; nacionalna referenca koristi se samo kad lokalna ne postoji. Bez jedinstvenog podudaranja prikazujemo da nema dovoljno podataka — ne nagađamo cijenu.</p>
      <div className="list">{lines.map((line, index) => {
        const r = assessLine(line);
        return <div className="item" key={line.key} style={{ display: "block" }}>
          <strong>Stavka {index + 1}</strong>
          <div className="grid2"><div className="field"><label>Točan naziv stavke</label><input value={line.name} maxLength={120} onChange={e => updateLine(line.key, "name", e.target.value)} placeholder="Naziv iz ponude" /></div><div className="field"><label>Jedinica</label><input value={line.unit} maxLength={12} onChange={e => updateLine(line.key, "unit", e.target.value)} placeholder="m², kom, m" /></div></div>
          <div className="grid2"><div className="field"><label>Količina</label><input type="number" min="0.01" step="0.01" value={line.quantity} onChange={e => updateLine(line.key, "quantity", e.target.value)} /></div><div className="field"><label>Ukupna cijena stavke (€)</label><input type="number" min="0.01" step="0.01" value={line.total} onChange={e => updateLine(line.key, "total", e.target.value)} /></div></div>
          {r && <div className="notice" role="status">{r.ambiguous || !r.match ? "Nema dovoljno podataka za sigurnu usporedbu." : r.status === "within" ? "Jedinična cijena je unutar objavljenog raspona." : r.status === "above" ? "Jedinična cijena je iznad objavljenog raspona." : r.status === "below" ? "Jedinična cijena je ispod raspona — provjeri opseg i uključene radove." : r.status === "below_floor" ? "Cijena je ispod objavljene početne cijene — provjeri opseg i izvor." : "Cijena je na ili iznad objavljene početne cijene."}{r.match && <> Izračun {money(r.unitPrice)}/{line.unit}; referenca {r.match.price_is_floor ? "od " + money(Number(r.match.price_min_eur)) : money(Number(r.match.price_min_eur)) + " – " + money(Number(r.match.price_max_eur))}/{r.match.unit}; područje {r.match.region}; uzorak {r.match.sample_count}; pouzdanost {r.match.confidence}; datum {new Date(r.match.observed_on + "T12:00:00").toLocaleDateString("hr-HR")}. {r.match.scope && <>Opseg: {r.match.scope}. </>}<a href={r.match.source_url} target="_blank" rel="noreferrer">Izvor: {r.match.source_name}</a>{r.match.includes?.length ? <> · Uključuje: {r.match.includes.join(", ")}</> : null}{r.match.excludes?.length ? <> · Ne uključuje: {r.match.excludes.join(", ")}</> : null}</>}</div>}
        </div>;
      })}</div>
      <button type="button" className="light" disabled={lines.length >= 20} onClick={() => setLines(current => [...current, { key: crypto.randomUUID(), name: "", quantity: "1", unit: "m²", total: "" }])}>+ Dodaj stavku (do 20)</button>
    </div>

    {rows.length > 0 && <div className="list" style={{ marginTop: 16 }}>{rows.map(row => {
      const analysis = readAnalysis(row.assessment);
      const amount = Number(row.total_eur);
      const delta = budgetEur !== null ? amount - budgetEur : null;
      return <article className="panel" key={row.id}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><strong>{row.file_name}</strong><strong>{money(amount)}</strong></div>
        <p className="muted">{new Date(row.created_at).toLocaleDateString("hr-HR")} · {delta === null ? "Budžet nije zadan" : delta > 0 ? money(delta) + " iznad budžeta" : money(Math.abs(delta)) + " ispod budžeta"}</p>
        {row.notes && <p>{row.notes}</p>}
        {analysis ? renderAnalysis(analysis) : row.assessment === "pending" ? <p className="muted">Analiza još nije dovršena.</p> : null}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <button type="button" className="light" onClick={() => openFile(row.file_path)}>Otvori ponudu</button>
          {analysis && <button type="button" className="light" onClick={() => exportAnalysisPdf(row, analysis)}>Ispiši / Spremi AI izvještaj kao PDF</button>}
          <button type="button" className="light" disabled={analyzingId !== null || busy} onClick={() => runAnalysis(row.id)}>{analyzingId === row.id ? "Analiziram…" : analysis ? "Ponovi AI analizu" : "Pokreni AI analizu"}</button>
        </div>
      </article>;
    })}</div>}
  </section>;
}
