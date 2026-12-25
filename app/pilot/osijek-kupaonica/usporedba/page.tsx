"use client";

import Link from "next/link";
import { useState } from "react";
import { blankQuote, QUOTE_ITEMS, summarize, toCents, type Quote, type QuoteRow, type RowKey, type ScopeStatus, type VatBasis } from "@/lib/osijek-quote-compare";

const format = new Intl.NumberFormat("hr-HR", { style: "currency", currency: "EUR" });
function sample(side: "A" | "B"): Quote {
  const quote = blankQuote();
  quote.vat = "included";
  const values = side === "A" ? ["340","520","260","310","980","420"] : ["300","560","240","279","920",""];
  QUOTE_ITEMS.forEach(([key], i) => { quote.rows[key] = { status: values[i] ? "yes" : "unknown", amount: values[i] }; });
  return quote;
}

function RowFields({side,name,row,change}: {side:"A"|"B";name:string;row:QuoteRow;change:(r:QuoteRow)=>void}) {
  const invalid = row.amount.trim() !== "" && toCents(row.amount) === null;
  return <div className="quote-fields">
    <label className="quote-label">
      <span>Ponuda {side}<span className="quote-sr"> · {name}</span></span>
      <select value={row.status} onChange={(e) => { const status=e.target.value as ScopeStatus; change({status,amount:status==="yes"?row.amount:""}); }}>
        <option value="">Odaberi status</option><option value="yes">Uključeno</option><option value="no">Nije uključeno</option><option value="unknown">Nije jasno</option>
      </select>
    </label>
    {row.status === "yes" && <label className="quote-label">
      <span>Iznos (EUR)<span className="quote-sr"> · ponuda {side} · {name}</span></span>
      <input inputMode="decimal" maxLength={10} value={row.amount} onChange={(e) => change({...row,amount:e.target.value})} placeholder="npr. 120,50" aria-invalid={invalid} />
      {invalid && <small className="quote-error">Unesi iznos bez točke za tisućice.</small>}
    </label>}
    {row.status === "no" && <small className="quote-missing">Izvan ove ponude</small>}
  </div>;
}

export default function CompareBathroomQuotes() {
  const [a,setA]=useState<Quote>(blankQuote);
  const [b,setB]=useState<Quote>(blankQuote);
  const [isDemo,setIsDemo]=useState(false);
  const s=summarize(a,b);

  function update(side:"A"|"B",key:RowKey,row:QuoteRow) {
    (side==="A"?setA:setB)((q)=>({...q,rows:{...q.rows,[key]:row}}));
  }
  function loadSample(){setA(sample("A"));setB(sample("B"));setIsDemo(true);}
  function reset(){setA(blankQuote());setB(blankQuote());setIsDemo(false);}

  return <main className="page quote-compare">
    <div className="wrap">
      <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/pilot/osijek-kupaonica">← Opis renovacije</Link></nav>
      <header className="quote-hero">
        <p className="quote-kicker">RENOVA PILOT · KUPAONICA</p>
        <h1>Usporedi što zapravo dobivaš.</h1>
        <p>Prepiši stavke iz dvije ponude. Vidi što je uključeno u obje, što izostaje i što trebaš pitati prije odluke.</p>
        <div className="quote-actions"><button type="button" className="btn lime" onClick={loadSample}>Isprobaj s primjerom</button><button type="button" className="btn light" onClick={reset}>Očisti unos</button></div>
      </header>
      {isDemo && <p className="quote-notice"><strong>Izmišljeni primjer.</strong> Iznosi ne predstavljaju tržišnu cijenu ni ponudu stvarnog izvođača.</p>}
      <p className="quote-private">Nema računa, uploada ili slanja ponuda. Unos se ne sprema. Slobodno prepiši samo iznose i stavke, bez imena ili adrese.</p>
      <section className="quote-results" aria-labelledby="quote-result-title">
        <h2 id="quote-result-title">Zajedničke stavke</h2>
        <div role="status">
          <p><strong>{s.common.length} od {QUOTE_ITEMS.length}</strong> stavki ima cijenu u obje ponude.</p>
          {s.vatMatches && s.common.length > 0 ? <p>A: <strong>{format.format(s.aCommon/100)}</strong> · B: <strong>{format.format(s.bCommon/100)}</strong><small> Zbroj samo zajedničkih stavki, ne ukupna cijena renovacije.</small></p> : <p>{s.common.length ? "Zbroj prikazujemo tek kad obje ponude koriste istu osnovu PDV-a." : "Označi uključene stavke i upiši iznose za obje ponude."}</p>}
          {s.followUps.length > 0 && <p><strong>Razjasni:</strong> {s.followUps.map(([,label])=>label).join(", ")}.</p>}
          {s.excluded.length > 0 && <p><strong>Nije uključeno u barem jednu ponudu:</strong> {s.excluded.map(([,label])=>label).join(", ")}.</p>}
        </div>
      </section>
      <section className="quote-vat" aria-labelledby="basis-title">
        <h2 id="basis-title">Je li PDV uključen u iznose?</h2>
        <div>{(["A","B"] as const).map(side=><label key={side} className="quote-label">Osnova cijene · ponuda {side}
          <select value={(side==="A"?a:b).vat} onChange={(e)=>{const vat=e.target.value as VatBasis;(side==="A"?setA:setB)(q=>({...q,vat}));}}>
            <option value="">Nije jasno</option><option value="included">Iznosi s PDV-om</option><option value="excluded">Iznosi bez PDV-a</option>
          </select>
        </label>)}</div>
      </section>
      <section aria-label="Uređivanje stavki u ponudama">
        {QUOTE_ITEMS.map(([key,label])=><section className="quote-row" key={key} aria-labelledby={"row-"+key}>
          <h2 id={"row-"+key}>{label}</h2>
          <RowFields side="A" name={label} row={a.rows[key]} change={(row)=>update("A",key,row)} />
          <RowFields side="B" name={label} row={b.rows[key]} change={(row)=>update("B",key,row)} />
        </section>)}
      </section>
      <section className="quote-finish">
        <h2>Što još provjeriti?</h2><p>Dogovori je li materijal uključen, kada radovi počinju, koliko traju, što pokriva jamstvo i kako se odobravaju dodatni radovi.</p>
        <a href="#quote-result-title">Natrag na usporedbu ↑</a>
      </section>
    </div>
    <style jsx global>{`
      .quote-compare{padding-bottom:48px}
      .quote-compare .quote-hero{margin:clamp(20px,5vw,56px) 0 15px;padding:clamp(21px,5vw,55px);border-radius:24px;background:#193d2d;color:white}
      .quote-compare .quote-kicker{color:#dcf68c;letter-spacing:.13em;font-weight:800;font-size:.73rem}
      .quote-compare .quote-hero h1{color:#fff;font-size:clamp(2rem,7vw,4rem);line-height:1.04;letter-spacing:-.04em;max-width:19ch;margin:.25em 0}
      .quote-compare .quote-hero p:not(.quote-kicker){color:#e2eee6;max-width:59ch;line-height:1.55}
      .quote-compare .quote-actions{display:flex;flex-wrap:wrap;gap:8px}.quote-compare .quote-actions button{min-height:44px}
      .quote-compare .quote-notice{background:#edf3e6;color:#244b36;padding:13px;border-radius:12px}
      .quote-compare .quote-private{color:#4d6255;line-height:1.5}
      .quote-compare .quote-results,.quote-compare .quote-vat{background:#eef4e9;border:1px solid #dce8da;border-radius:17px;padding:clamp(14px,3vw,26px);margin:14px 0}
      .quote-compare .quote-results h2,.quote-compare .quote-vat h2{margin:0 0 9px}.quote-compare .quote-results p{margin:6px 0;line-height:1.55}
      .quote-compare .quote-results small{display:block;color:#4d6255}
      .quote-compare .quote-vat>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .quote-compare .quote-row{display:grid;grid-template-columns:1fr 1.15fr 1.15fr;align-items:start;gap:10px;background:white;border:1px solid #dfe8df;border-radius:14px;padding:clamp(11px,3vw,20px);margin:10px 0}
      .quote-compare .quote-row h2{font-size:1.08rem;margin:5px 0}
      .quote-compare .quote-fields,.quote-compare .quote-label{display:grid;gap:4px;min-width:0}.quote-compare .quote-fields{gap:7px}
      .quote-compare .quote-label{font-size:.88rem;font-weight:700;color:#254938}
      .quote-compare select,.quote-compare input{width:100%;min-width:0;min-height:44px;font-size:16px}
      .quote-compare .quote-error,.quote-compare .quote-missing{color:#773831;line-height:1.4}.quote-compare input[aria-invalid=true]{border-color:#a3433c}
      .quote-compare .quote-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
      .quote-compare .quote-finish{margin-top:22px;padding:20px;background:#f3f6f0;border-radius:15px}
      @media(max-width:720px){.quote-compare .quote-row{grid-template-columns:repeat(2,minmax(0,1fr))}.quote-compare .quote-row h2{grid-column:1/-1}}
    `}</style>
  </main>;
}
