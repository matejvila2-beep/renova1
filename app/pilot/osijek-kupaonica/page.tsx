"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { savePilotDescription } from "@/lib/osijek-pilot-transfer";
import { useEffect, useRef, useState } from "react";
import { formatPilotBrief, parsePilotBrief, PILOT_EXTRAS, PILOT_ID, PILOT_TIMING } from "@/lib/osijek-bathroom-pilot";

import { parseOsijekScopeHandoff, type PilotScopeLine } from "@/lib/osijek-scope-handoff";

function localDay(value: Date) {
  return [String(value.getFullYear()).padStart(4, "0"), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
}

function preferredDateLabel(value: string, today: string) {
  if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < today || value > "9999-12-31") return "";
  const [year, month, day] = value.split("-").map(Number);
  const local = new Date(year, month - 1, day, 12);
  return localDay(local) === value ? day + ". " + month + ". " + year + "." : "";
}

export default function BathroomPilot() {
  const router = useRouter();
  const [transferStatus, setTransferStatus] = useState("");
  const [area, setArea] = useState("");
  const [start, setStart] = useState("flex");
  const [preferredDate, setPreferredDate] = useState("");
  const [today, setToday] = useState("");
  const [dateNotice, setDateNotice] = useState("");
  useEffect(() => {
    const refresh = () => setToday(localDay(new Date()));
    refresh();
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(interval); };
  }, []);
  const dateLabel = preferredDateLabel(preferredDate, today);
  useEffect(() => {
    if (preferredDate && today && !dateLabel) {
      setPreferredDate("");
      setDateNotice("Datum je uklonjen. Odaberi danas ili neki kasniji datum.");
      setCopyStatus("");
      setTransferStatus("");
    }
  }, [preferredDate, today, dateLabel]);
  const [siteNote, setSiteNote] = useState("");
  const [extras, setExtras] = useState<string[]>([]);
  const [copyStatus, setCopyStatus] = useState("");
  const previewRef = useRef<HTMLDetailsElement>(null);
  const [imported, setImported] = useState<PilotScopeLine[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [materials, setMaterials] = useState("dogovor");
  useEffect(() => {
    const incoming = new URLSearchParams(window.location.search).get("radovi");
    if (incoming) setImported(parseOsijekScopeHandoff(incoming));
  }, []);
  const included = imported.filter((_, index) => !removed.includes(index));
  const hasScope = included.length > 0;
  const needsReview = imported.length > 0 && !reviewed;
  const supply = materials === "ja" ? "Dio ili sav materijal nabavljam ja; potvrditi točan popis." : materials === "izvodac" ? "Materijal nabavlja izvođač; navesti ga odvojeno od rada." : "Dogovoriti tko nabavlja materijal i odvojiti ga od rada.";
  const params = new URLSearchParams({ pilot: PILOT_ID, room: "Kupaonica", start: dateLabel ? "flex" : start });
  if (area.trim()) params.set("area", area.trim());
  if (extras.length) params.set("extra", extras.join(","));
  const brief = parsePilotBrief(params);
  const baseText = brief ? (hasScope ? [
    "Obnova kupaonice · Osijek",
    ...formatPilotBrief(brief).split("\n").slice(1, brief.extras.length ? 4 : 3),
    "Radovi za pregled (količine provjeriti na licu mjesta):",
    ...included.map(line => "• " + line.label + ": " + line.quantity.toLocaleString("hr-HR", { maximumFractionDigits: 2 }) + " " + line.unit),
    "Materijal: " + supply,
    "Molim navesti je li odvoz uključen, je li PDV uključen, što cijena ne pokriva te okvirni početak i trajanje radova."
  ].join("\n") : formatPilotBrief(brief)) : "";
  const datedText = dateLabel && baseText ? baseText.replace(/^Željeni početak: .*$/m, "Najraniji željeni početak: " + dateLabel + " Termin nije rezerviran.") : baseText;
  const note = siteNote.replace(/\s+/g, " ").trim();
  const text = note && datedText ? datedText + "\nNapomena za izvođača: " + note : datedText;
  const needsTransfer = hasScope || Boolean(dateLabel || note);
  const invalidArea = Boolean(area.trim() && !brief?.area);

  function checkDateNow() {
    const currentDay = localDay(new Date());
    setToday(currentDay);
    return !preferredDate || Boolean(preferredDateLabel(preferredDate, currentDay));
  }

  function toggle(key: string) {
    setExtras((items) => items.includes(key) ? items.filter((item) => item !== key) : [...items, key]);
    setCopyStatus("");
  }

  function transferBrief() {
    if (!needsTransfer || needsReview || invalidArea || !checkDateNow()) return;
    const token = savePilotDescription(text);
    if (!token) {
      if (previewRef.current) previewRef.current.open = true;
      setTransferStatus("Ne mogu prenijeti cijeli opis u ovom pregledniku. Kopiraj opis pa ga zalijepi u osnovni obrazac.");
      return;
    }
    const destination = new URLSearchParams(params);
    destination.set("opis", token);
    router.push("/novi-projekt?" + destination);
  }

  async function copyBrief() {
    if (needsReview || invalidArea || !checkDateNow()) return;
    setTransferStatus("");
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("Opis je kopiran.");
    } catch {
      if (previewRef.current) previewRef.current.open = true;
      setCopyStatus("Kopiranje nije dostupno. Opis možeš označiti i kopirati ručno.");
    }
  }

  return <main className="page pilot">
    <div className="wrap">
      <a className="pilot-skip" href="#slozi-upit">Preskoči na pripremu upita</a>
      <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/inspiracija">Inspiracija ↗</Link></nav>
      <header className="pilot-hero">
        <p className="pilot-kicker">RENOVA PILOT · OSIJEK</p>
        <h1>Planiraš obnovu kupaonice u Osijeku?</h1>
        <p>Složi opis radova tako da ponude možeš usporediti po istim stavkama. Kreni bez računa i bez obveze.</p>
        <div className="pilot-hero-actions"><a className="btn lime" href="#slozi-upit">Složi opis renovacije <span aria-hidden="true">↓</span></a><Link className="btn light" href="/pilot/osijek-kupaonica/usporedba">Već imam ponude ↗</Link></div>
      </header>
      <p className="pilot-notice"><strong>Probni prikaz.</strong> Ovdje možeš složiti i kopirati opis. Ništa se ne šalje izvođačima i ne obećavamo ponudu ili termin.</p>

      <div className="pilot-grid" id="slozi-upit" tabIndex={-1} aria-label="Priprema opisa renovacije">
        <section className="pilot-panel" aria-labelledby="pilot-form-title">
          <p className="pilot-step">01 / TVOJA KUPAONICA</p>
          <h2 id="pilot-form-title">Što želiš napraviti?</h2>
          {imported.length > 0 && <fieldset className="pilot-extras pilot-import">
            <legend>Radovi iz kalkulatora</legend>
            <p>Provjeri količine i isključi stavke koje ne pripadaju kupaonici ili se preklapaju. Kvadrati pločica nisu površina poda. Cijene i izvori nisu preneseni.</p>
            {imported.map((line, index) => <label key={line.id+"-"+index}>
              <input type="checkbox" checked={!removed.includes(index)} onChange={() => { setRemoved(old => old.includes(index) ? old.filter(x => x !== index) : [...old, index]); setReviewed(false); setCopyStatus(""); }} />
              <span>{line.label} · <strong>{line.quantity.toLocaleString("hr-HR", { maximumFractionDigits: 2 })} {line.unit}</strong></span>
            </label>)}
            {hasScope && <div className="pilot-field">
              <label htmlFor="pilot-materials">Tko nabavlja materijal?</label>
              <select id="pilot-materials" value={materials} onChange={(event) => { setMaterials(event.target.value); setCopyStatus(""); }}>
                <option value="dogovor">Još je za dogovor</option><option value="ja">Ja nabavljam dio ili sve</option><option value="izvodac">Izvođač nabavlja</option>
              </select>
            </div>}
            <label><input type="checkbox" checked={reviewed} onChange={(event) => { setReviewed(event.target.checked); setCopyStatus(""); }} /> Pregledao/la sam popis za svoj upit</label>
          </fieldset>}
          <div className="pilot-field">
            <label htmlFor="pilot-area">Površina poda (m²)</label>
            <input id="pilot-area" inputMode="decimal" maxLength={5} value={area} onChange={(e) => { setArea(e.target.value); setCopyStatus(""); }} placeholder="npr. 5,5" aria-invalid={invalidArea} aria-describedby="pilot-area-help" />
            <small id="pilot-area-help">{invalidArea ? "Upiši broj od 1 do 50, s najviše jednom decimalom." : "Možeš ostaviti prazno ako još nisi izmjerio."}</small>
          </div>
          <div className="pilot-field">
            <label htmlFor="pilot-start">Kada bi krenuo s radovima?</label>
            <select id="pilot-start" value={start} onChange={(e) => { setStart(e.target.value); setCopyStatus(""); }}>
              {PILOT_TIMING.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="pilot-field">
            <label htmlFor="pilot-preferred-date">Najraniji datum početka (neobavezno)</label>
            <input id="pilot-preferred-date" type="date" min={today || undefined} max="9999-12-31" value={dateLabel ? preferredDate : ""} aria-describedby="pilot-preferred-date-help" onChange={event => {
              const value = event.target.value;
              const currentDay = localDay(new Date());
              setToday(currentDay);
              setPreferredDate(value && preferredDateLabel(value, currentDay) ? value : "");
              setDateNotice(value && !preferredDateLabel(value, currentDay) ? "Odaberi danas ili neki kasniji datum." : "");
              setCopyStatus("");
              setTransferStatus("");
            }} />
            <small id="pilot-preferred-date-help">Ako upišeš datum, on zamjenjuje okvirni početak u opisu. Datum ne rezervira termin.</small>
            {dateNotice && <small role="alert">{dateNotice}</small>}
          </div>
          <details className="pilot-disclosure">
            <summary>Detalji za izvođača <small>Neobavezno</small></summary>
            <div className="pilot-field">
              <label htmlFor="pilot-site-note">Pristup, količine i tko nabavlja materijal</label>
              <textarea id="pilot-site-note" rows={3} maxLength={350} value={siteNote} aria-describedby="pilot-site-note-help" onChange={event => {
                setSiteNote(event.target.value);
                setCopyStatus("");
                setTransferStatus("");
              }} />
              <small id="pilot-site-note-help">Npr. drugi kat bez lifta, oko 22 m² pločica koje nabavljam ja. Ne upisuj adresu ni broj telefona.</small>
            </div>
          </details>
          <details className="pilot-disclosure">
            <summary>Dodatne želje <small>{extras.length ? extras.length+" odabrano" : "Neobavezno"}</small></summary>
            <fieldset className="pilot-extras" aria-label="Dodatne želje">
              {PILOT_EXTRAS.map(([key, label]) => <label key={key}>
                <input type="checkbox" checked={extras.includes(key)} onChange={() => toggle(key)} />{label}
              </label>)}
            </fieldset>
          </details>
        </section>

        <section className="pilot-panel pilot-result" aria-labelledby="pilot-result-title">
          <p className="pilot-step">02 / TVOJ OPIS</p>
          <h2 id="pilot-result-title">Isti opis za svaku ponudu.</h2>
          <p>Traži da izvođač odvoji rad i materijal te jasno navede što nije uključeno.</p>
          <div className="pilot-actions">
            <button type="button" className="btn light" disabled={invalidArea || needsReview} onClick={() => void copyBrief()}>Kopiraj opis</button>
            {invalidArea ? <span className="pilot-disabled">Ispravi površinu za nastavak.</span> : needsReview ? <span className="pilot-disabled">Pregledaj popis prije kopiranja.</span> : needsTransfer ? <button type="button" className="btn lime" onClick={transferBrief}>Pripremi prijenos opisa ↗</button> : <Link className="btn lime" href={"/novi-projekt?" + params.toString()}>Prenesi u novi projekt ↗</Link>}
            {transferStatus && !needsReview && !invalidArea && <Link className="btn light" href={"/novi-projekt?" + params.toString()}>Otvori osnovni obrazac ↗</Link>}
          </div>
          <p className="pilot-status" role="status">{transferStatus || copyStatus}</p>
          <small>{needsTransfer ? "U istom tabu nakon prijave možeš dodati ovaj opis u projekt. Ništa se ne šalje automatski." : "Prijenos otvara obrazac. Upit se ne šalje dok ga sam ne potvrdiš."}</small>
          <details ref={previewRef} className="pilot-disclosure">
            <summary>Pregledaj pripremljeni opis</summary>
            <pre aria-label="Pripremljeni opis renovacije">{text}</pre>
          </details>
        </section>
      </div>
      <section className="pilot-faq" aria-labelledby="pilot-faq">
        <h2 id="pilot-faq">Prije nego usporediš cijene</h2><p>Već imaš dvije ponude? <Link href="/pilot/osijek-kupaonica/usporedba">Usporedi ih stavku po stavku ↗</Link></p>
        <details><summary>Što treba biti u usporedivoj ponudi?</summary><p>Opseg radova, rad i materijal, odvoz, PDV, početak i trajanje, jamstvo te što nije uključeno. Ovdje ne računamo cijenu niti potvrđujemo ponudu.</p></details>
        <details><summary>Moram li odmah dati adresu ili fotografije?</summary><p>Ne. Za početni opis dovoljan je grad i okvirna površina. Adresu dijeli tek kad sam dogovoriš obilazak.</p></details>
      </section>
    </div>
    <style jsx>{`
      .pilot{padding-bottom:50px}
      .pilot-skip{position:absolute;top:8px;left:8px;z-index:20;padding:10px 13px;border-radius:8px;background:#fff;color:#173d2e;transform:translateY(-200%)}
      .pilot-skip:focus{transform:translateY(0)}
      .pilot a:focus-visible,.pilot button:focus-visible,.pilot input:focus-visible,.pilot select:focus-visible,.pilot summary:focus-visible,.pilot-grid:focus-visible{outline:2px solid #34764d;outline-offset:3px}
      .pilot-hero a:focus-visible,.pilot-hero-actions :global(a:focus-visible){outline-color:#dbf78b}
      .pilot-hero{margin:clamp(20px,5vw,58px) 0 16px;padding:clamp(22px,6vw,65px);border-radius:26px;background:#173d2e;color:#fff}
      .pilot-kicker,.pilot-step{font-size:.72rem;letter-spacing:.13em;font-weight:800;margin:0 0 8px}
      .pilot-kicker{color:#dbf78b}.pilot-step{color:#3a684c}
      .pilot-hero h1{color:#fff;font-size:clamp(2rem,7vw,4.4rem);line-height:1.04;letter-spacing:-.05em;max-width:16ch;margin:.2em 0}
      .pilot-hero p:not(.pilot-kicker){color:#dfebe2;max-width:53ch;line-height:1.55}
      .pilot-hero-actions{display:flex;flex-wrap:wrap;gap:8px}
      .pilot-hero-actions :global(.btn){min-height:44px;white-space:normal;text-align:center}
      .pilot-hero a,.pilot-actions :global(.btn){min-height:44px;white-space:normal;text-align:center}
      .pilot-notice{background:#edf3e6;color:#244b36;padding:13px 15px;border-radius:12px;line-height:1.55}
      .pilot-grid{display:grid;grid-template-columns:1fr 1.12fr;gap:14px;scroll-margin-top:16px}
      .pilot-panel{min-width:0;background:#fff;border:1px solid #dfe8df;border-radius:20px;padding:clamp(17px,4vw,36px)}
      .pilot-disclosure{margin:12px 0 0;padding:0 12px;border:1px solid #dfe8df;border-radius:12px;background:#fff}
      .pilot-disclosure summary{min-height:44px;padding:12px 0;cursor:pointer;font-weight:750;color:#254938}
      .pilot-disclosure summary small{margin-left:7px;font-size:.81rem;font-weight:500;color:#4d6255}
      .pilot-disclosure summary:focus-visible{outline:2px solid #34764d;outline-offset:3px}
      .pilot-disclosure[open]{padding-bottom:10px}
      .pilot-panel h2{margin:.25em 0 .45em}.pilot-result{background:#f3f6f0}.pilot-result p{line-height:1.5}
      .pilot-field{display:grid;gap:5px;margin-bottom:16px}.pilot-field label,.pilot-extras legend{font-weight:750}
      .pilot-field input,.pilot-field select,.pilot-field textarea{width:100%;min-height:44px;font-size:16px}
      .pilot-field small,.pilot-result small,.pilot-extras span{color:#4d6255}.pilot-field input[aria-invalid=true]{border-color:#a3433c}
      .pilot-extras{display:grid;gap:5px;margin:0;padding:0;border:0;min-width:0}.pilot-extras legend{margin-bottom:6px}
      .pilot-extras label{display:flex;align-items:center;gap:9px;min-height:44px;padding:4px 8px;background:#f4f7f2;border-radius:9px}
      .pilot-import{background:#edf4e9;padding:12px;border-radius:12px;margin:12px 0 18px}.pilot-import p{margin:0 0 6px;font-size:.92rem}.pilot-import .pilot-field{margin:9px 0}.pilot-import .pilot-field label{min-height:0;padding:0}
      .pilot-extras input{width:18px;height:18px;flex-shrink:0;accent-color:#24513d}
      .pilot-extras label:focus-within{outline:2px solid #34764d;outline-offset:2px}
      pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.55;background:#fff;border:1px solid #dfe8df;border-radius:12px;padding:13px}
      .pilot-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .pilot-status{color:#295c42;margin:6px 0}.pilot-disabled{color:#7b322d}
      .pilot-faq{margin:26px 0}.pilot-faq details{border-bottom:1px solid #dfe8df;padding:9px 0}
      .pilot-faq summary{font-weight:700;cursor:pointer;min-height:44px;padding:8px 0}
      @media(max-width:700px){.pilot-grid{grid-template-columns:minmax(0,1fr)}.pilot-actions :global(.btn){width:100%}}
    `}</style>
  </main>;
}
