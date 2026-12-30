"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { blankQuote, prepareQuoteQuestions, QUOTE_ITEMS, summarize, toCents, type Quote, type QuoteRow, type RowKey, type ScopeStatus, type VatBasis } from "@/lib/osijek-quote-compare";

const format = new Intl.NumberFormat("hr-HR", { style: "currency", currency: "EUR" });
function sample(side: "A" | "B"): Quote {
  const quote = blankQuote();
  quote.vat = "included";
  const values = side === "A" ? ["340","520","260","310","980","420"] : ["300","560","240","279","920",""];
  QUOTE_ITEMS.forEach(([key], i) => { quote.rows[key] = { status: values[i] ? "yes" : "unknown", amount: values[i] }; });
  return quote;
}

function rowStatus(row:QuoteRow) {
  if(row.status==="no")return "nije uključeno";
  if(row.status==="unknown")return "nije jasno";
  if(row.status==="yes")return row.amount.trim()===""?"upiši iznos":toCents(row.amount)===null?"ispravi iznos":"ima cijenu";
  return "bez unosa";
}

function RowFields({side,rowKey,name,row,change}: {side:"A"|"B";rowKey:RowKey;name:string;row:QuoteRow;change:(r:QuoteRow)=>void}) {
  const invalid = row.amount.trim() !== "" && toCents(row.amount) === null;
  const errorId = "quote-error-" + side + "-" + rowKey;
  return <div className="quote-fields">
    <label className="quote-label">
      <span>Ponuda {side}<span className="quote-sr"> · {name}</span></span>
      <select value={row.status} onChange={(e) => { const status=e.target.value as ScopeStatus; change({status,amount:status==="yes"?row.amount:""}); }}>
        <option value="">Odaberi status</option><option value="yes">Uključeno</option><option value="no">Nije uključeno</option><option value="unknown">Nije jasno</option>
      </select>
    </label>
    {row.status === "yes" && <label className="quote-label">
      <span>Iznos (EUR)<span className="quote-sr"> · ponuda {side} · {name}</span></span>
      <input inputMode="decimal" maxLength={10} value={row.amount} onChange={(e) => change({...row,amount:e.target.value})} placeholder="npr. 120,50" aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined} />
      {invalid && <small id={errorId} className="quote-error">Unesi iznos bez razdjelnika tisućica, npr. 1200,50.</small>}
    </label>}
    {row.status === "no" && <small className="quote-missing">Izvan ove ponude</small>}
  </div>;
}

export default function PremiumEditor({until}:{until:number}) {
  const [expired,setExpired]=useState(false);
  useEffect(()=>{
    let timer:number;
    function check(){
      window.clearTimeout(timer);
      const left=until-Date.now();
      if(left<=0)setExpired(true);
      else timer=window.setTimeout(check,Math.min(left,86400000));
    }
    check();
    window.addEventListener("pageshow",check);
    return ()=>{window.clearTimeout(timer);window.removeEventListener("pageshow",check);};
  },[until]);
  if(expired)return <main className="page"><div className="wrap"><h1>Provjeri Premium pristup</h1><a href="/pilot/osijek-kupaonica/usporedba">Provjeri ponovno</a></div></main>;
  return <CompareBathroomQuotes/>;
}

function CompareBathroomQuotes() {
  const [a,setA]=useState<Quote>(blankQuote);
  const [b,setB]=useState<Quote>(blankQuote);
  const [isDemo,setIsDemo]=useState(false);
  const s=summarize(a,b);
  const [copy,setCopy]=useState("");
  const drafts=[{side:"A",draft:prepareQuoteQuestions(a)},{side:"B",draft:prepareQuoteQuestions(b)}];
  const hasInput = drafts.some(({draft}) => Boolean(draft));
  const [pending,setPending] = useState<"demo"|"clear"|null>(null);
  const [actionNotice,setActionNotice] = useState("");
  const safeChoice = useRef<HTMLButtonElement>(null);
  const actionTrigger = useRef<HTMLButtonElement|null>(null);
  useEffect(() => { if(pending) safeChoice.current?.focus(); }, [pending]);

  function update(side:"A"|"B",key:RowKey,row:QuoteRow) {
    setCopy("");
    (side==="A"?setA:setB)((q)=>({...q,rows:{...q.rows,[key]:row}}));
  }
  function applyAction(action:"demo"|"clear") {
    setA(action==="demo"?sample("A"):blankQuote());
    setB(action==="demo"?sample("B"):blankQuote());
    setIsDemo(action==="demo");
    setCopy("");
    setActionNotice(action==="demo"?"Učitan je izmišljeni primjer.":"Unos je očišćen.");
  }
  function requestAction(action:"demo"|"clear",button:HTMLButtonElement) {
    setActionNotice("");
    if(!hasInput){applyAction(action);return;}
    actionTrigger.current=button;
    setPending(action);
  }
  function closeAction(confirm:boolean) {
    if(confirm&&pending)applyAction(pending);
    setPending(null);
    const trigger=actionTrigger.current;
    requestAnimationFrame(()=>trigger?.focus());
  }
  async function copyDraft(side:string,message:string){
    try { await navigator.clipboard.writeText(message);setCopy("Pitanja za ponudu "+side+" su kopirana."); }
    catch { setCopy("Kopiranje nije dostupno. Možeš označiti i kopirati tekst poruke."); }
  }

  return <main className="page quote-compare">
    <div className="wrap">
      <a className="quote-skip" href="#quote-input">Preskoči na unos ponuda</a>
      <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/pilot/osijek-kupaonica">← Opis renovacije</Link></nav>
      <header className="quote-hero">
        <p className="quote-kicker">RENOVA PILOT · KUPAONICA</p>
        <h1>Usporedi što zapravo dobivaš.</h1>
        <p>Prepiši stavke iz dvije ponude. Vidi što je uključeno u obje, što izostaje i što trebaš pitati prije odluke.</p>
        <div className="quote-actions"><button type="button" className="btn lime" aria-expanded={pending==="demo"} aria-controls="quote-action-check" onClick={(event)=>requestAction("demo",event.currentTarget)}>Isprobaj s primjerom</button><button type="button" className="btn light" aria-expanded={pending==="clear"} aria-controls="quote-action-check" onClick={(event)=>requestAction("clear",event.currentTarget)}>Očisti unos</button></div>
        <div id="quote-action-check" hidden={!pending} className="quote-action-check" role="group" aria-labelledby="quote-action-label" onKeyDown={(event)=>{if(event.key==="Escape"&&pending){event.preventDefault();closeAction(false);}}}>
          <p id="quote-action-label">{pending==="demo"?"Primjer će zamijeniti trenutačni unos.":"Brisanjem se uklanjaju oba unesena iznosa i sve označene stavke."}</p>
          <div className="quote-actions"><button type="button" className="btn light" ref={safeChoice} onClick={()=>closeAction(false)}>Zadrži trenutačni unos</button><button type="button" className="btn" onClick={()=>closeAction(true)}>{pending==="demo"?"Zamijeni unos primjerom":"Potvrdi brisanje"}</button></div>
        </div>
        <p className="quote-sr" role="status">{actionNotice}</p>
      </header>
      {isDemo && <p className="quote-notice"><strong>Izmišljeni primjer.</strong> Iznosi ne predstavljaju tržišnu cijenu ni ponudu stvarnog izvođača.</p>}
      <p className="quote-private">Nema računa, uploada ili slanja ponuda. Unos se ne sprema. Slobodno prepiši samo iznose i stavke, bez imena ili adrese.</p>
      <section className="quote-results" aria-labelledby="quote-result-title">
        <h2 id="quote-result-title">Zajedničke stavke</h2>
        <p className="quote-sr" role="status">{s.common.length} od {QUOTE_ITEMS.length} stavki ima cijenu u obje ponude.</p>
        <div>
          <p><strong>{s.common.length} od {QUOTE_ITEMS.length}</strong> stavki ima cijenu u obje ponude.</p>
          {s.vatMatches && s.common.length > 0 ? <p>A: <strong>{format.format(s.aCommon/100)}</strong> · B: <strong>{format.format(s.bCommon/100)}</strong><small> Zbroj samo zajedničkih stavki, ne ukupna cijena renovacije.</small></p> : <p>{s.common.length ? "Zbroj prikazujemo tek kad obje ponude koriste istu osnovu PDV-a." : "Označi uključene stavke i upiši iznose za obje ponude."}</p>}
          {hasInput && s.followUps.length > 0 && <p><strong>Razjasni:</strong> {s.followUps.map(([,label])=>label).join(", ")}.</p>}
          {s.excluded.length > 0 && <p><strong>Nije uključeno u barem jednu ponudu:</strong> {s.excluded.map(([,label])=>label).join(", ")}.</p>}
        </div>
      </section>
      <section className="quote-vat" aria-labelledby="basis-title">
        <h2 id="basis-title">Je li PDV uključen u iznose?</h2>
        <div>{(["A","B"] as const).map(side=><label key={side} className="quote-label">Osnova cijene · ponuda {side}
          <select value={(side==="A"?a:b).vat} onChange={(e)=>{setCopy("");const vat=e.target.value as VatBasis;(side==="A"?setA:setB)(q=>({...q,vat}));}}>
            <option value="">Nije jasno</option><option value="included">Iznosi s PDV-om</option><option value="excluded">Iznosi bez PDV-a</option>
          </select>
        </label>)}</div>
      </section>
      <section id="quote-input" tabIndex={-1} aria-label="Uređivanje stavki u ponudama">
        {QUOTE_ITEMS.map(([key,label],index)=><section className="quote-row" key={key} aria-labelledby={"row-"+key}>
          <details open={index===0||undefined}>
            <summary><span id={"row-"+key} className="quote-row-title">{label}</span><small>A: {rowStatus(a.rows[key])} · B: {rowStatus(b.rows[key])}</small></summary>
            <div className="quote-row-grid">
              <RowFields side="A" rowKey={key} name={label} row={a.rows[key]} change={(row)=>update("A",key,row)} />
              <RowFields side="B" rowKey={key} name={label} row={b.rows[key]} change={(row)=>update("B",key,row)} />
            </div>
          </details>
        </section>)}
      </section>
      <section className="quote-questions" aria-labelledby="questions-title">
        <p className="quote-kicker">SLJEDEĆI KORAK</p>
        <h2 id="questions-title">Što pitati svakog izvođača?</h2>
        <p>RENOVA iz tvog unosa sastavi dvije odvojene poruke. Pregledaj i kopiraj samo onu koja ti treba. Ništa se ne šalje automatski.</p>
        {isDemo && <p className="quote-example">Još gledaš izmišljeni primjer. Za pitanja o svojim ponudama prvo očisti primjer i unesi vlastite stavke.</p>}
        <div className="quote-question-grid">
          {drafts.map(({side,draft})=>draft ? <details key={side} className="quote-question">
            <summary><strong>Pitanja za ponudu {side}</strong><span>{draft.questions.length} pitanja</span></summary>
            <pre>{draft.message}</pre>
            <button type="button" className="btn light" onClick={()=>void copyDraft(side,draft.message)}>Kopiraj pitanja za ponudu {side}</button>
          </details> : <div key={side} className="quote-question"><strong>Ponuda {side}</strong><p>Označi barem jednu stavku ili način iskazivanja PDV-a za pripremu pitanja.</p></div>)}
        </div>
        {hasInput&&!isDemo&&<div className="quote-print-action">
          <h3>Popis za provjeru prije odluke</h3>
          <p>Za razgovor s izvođačima ispiši samo otvorena pitanja. Bez cijena, imena i adrese.</p>
          <button type="button" className="btn light" onClick={()=>window.print()}>Ispiši popis pitanja</button>
        </div>}
        <p className="quote-copy-note" role="status">{copy}</p>
      </section>
      <section className="quote-finish">
        <h2>Što još provjeriti?</h2><p>Dogovori je li materijal uključen, kada radovi počinju, koliko traju, što pokriva jamstvo i kako se odobravaju dodatni radovi.</p>
        <div className="quote-actions"><Link className="btn lime" href="/pilot/osijek-kupaonica/budzet">Složi plan ukupnog budžeta ↗</Link><a className="btn light" href="#quote-result-title">Natrag na usporedbu ↑</a></div>
      </section>
      {hasInput&&!isDemo&&<section className="quote-print-sheet" aria-labelledby="quote-print-title">
        <p className="quote-print-kicker">RENOVA · KUPAONICA</p>
        <h1 id="quote-print-title">Što još provjeriti prije odluke?</h1>
        <p>Ponesi ovaj popis na razgovor. Ne uspoređuje cijene niti preporučuje izvođača.</p>
        <div className="quote-print-grid">
          {drafts.map(({side,draft})=>draft&&<div key={side} className="quote-print-group">
            <h2>Ponuda {side}</h2>
            <ol>{draft.questions.map((question,index)=><li key={index}>{question}</li>)}</ol>
          </div>)}
        </div>
      </section>}
    </div>
    <style jsx global>{`
      .quote-compare{padding-bottom:48px}
      .quote-compare .quote-print-sheet{display:none}
      .quote-compare .quote-print-action{background:#edf4e9;border-radius:12px;padding:14px;margin-top:12px}
      .quote-compare .quote-print-action h3,.quote-compare .quote-print-action p{margin:0 0 8px}
      @media print{
        .quote-compare:has(.quote-print-sheet) .wrap > :not(.quote-print-sheet){display:none!important}
        .quote-compare:has(.quote-print-sheet){padding:0!important;color:#17231f;background:#fff}
        .quote-compare .quote-print-sheet{display:block;color:#17231f;background:#fff;font:11pt/1.35 Arial,sans-serif}
        .quote-compare .quote-print-sheet h1{font-size:20pt;margin:0 0 6px}
        .quote-compare .quote-print-sheet h2{font-size:13pt;margin:0 0 7px;break-after:avoid}
        .quote-compare .quote-print-kicker{font-size:9pt;font-weight:bold;margin:0 0 8px}
        .quote-compare .quote-print-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:16px}
        .quote-compare .quote-print-group{border-top:1px solid #53675c;padding-top:8px}
        .quote-compare .quote-print-group ol{margin:0;padding:0 0 0 18px}
        .quote-compare .quote-print-group li{margin:0 0 7px;break-inside:avoid}
      }

      .quote-compare .quote-skip{position:absolute;top:8px;left:8px;z-index:20;padding:10px 13px;border-radius:8px;background:#fff;color:#173d2e;transform:translateY(-200%)}
      .quote-compare .quote-skip:focus{transform:translateY(0)}
      .quote-compare :is(a,button,input,select,summary,[tabindex]):focus-visible{outline:2px solid #34764d;outline-offset:3px}
      .quote-compare :is(.quote-hero,.quote-questions) :is(a,button):focus-visible{outline-color:#dcf68c}
      .quote-compare #quote-input{scroll-margin:20px}
      .quote-compare .quote-action-check{margin-top:12px;padding:12px;border-radius:10px;background:#f4f7f1;color:#173d2e}
      .quote-compare .quote-action-check p{color:#254938!important;margin:0 0 7px}
      .quote-compare .quote-action-check button:focus-visible{outline-color:#34764d}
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
      .quote-compare .quote-row{background:white;border:1px solid #dfe8df;border-radius:14px;padding:0 clamp(11px,3vw,20px);margin:8px 0}
      .quote-compare .quote-row summary{min-height:44px;padding:10px 0;cursor:pointer;color:#254938}
      .quote-compare .quote-row summary:focus-visible{outline:2px solid #34764d;outline-offset:3px}
      .quote-compare .quote-row-title{font-size:1.05rem;font-weight:750;margin-left:4px}
      .quote-compare .quote-row summary small{display:block;color:#4d6255;padding-left:17px}
      .quote-compare .quote-row-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:10px;padding:2px 0 14px}
      .quote-compare .quote-fields,.quote-compare .quote-label{display:grid;gap:4px;min-width:0}.quote-compare .quote-fields{gap:7px}
      .quote-compare .quote-label{font-size:.88rem;font-weight:700;color:#254938}
      .quote-compare select,.quote-compare input{width:100%;min-width:0;min-height:44px;font-size:16px}
      .quote-compare .quote-error,.quote-compare .quote-missing{color:#773831;line-height:1.4}.quote-compare input[aria-invalid=true]{border-color:#a3433c}
      .quote-compare .quote-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
      .quote-compare .quote-questions{margin-top:24px;padding:clamp(16px,4vw,36px);background:#193d2d;color:white;border-radius:20px}
      .quote-compare .quote-questions h2{color:white;margin:.25em 0}
      .quote-compare .quote-questions>p:not(.quote-kicker){color:#e2eee6;line-height:1.55}
      .quote-compare .quote-questions .quote-example{background:#365b46;border-radius:9px;padding:8px 11px}
      .quote-compare .quote-question-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
      .quote-compare .quote-question{color:#254938;background:#f4f7f1;border-radius:12px;padding:12px;min-width:0}
      .quote-compare .quote-question summary{min-height:44px;cursor:pointer;padding:9px 0}
      .quote-compare .quote-question summary span{display:inline-block;margin-left:7px;font-size:.81rem}
      .quote-compare .quote-question summary:focus-visible{outline:2px solid #34764d;outline-offset:3px}
      .quote-compare .quote-question pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.55}
      .quote-compare .quote-question button{min-height:44px;white-space:normal;width:100%;margin-bottom:3px}
      .quote-compare .quote-copy-note{margin:8px 0 0}
      .quote-compare .quote-copy-note:empty{display:none}
      @media(max-width:680px){.quote-compare .quote-question-grid{grid-template-columns:minmax(0,1fr)}}
      .quote-compare .quote-finish{margin-top:22px;padding:20px;background:#f3f6f0;border-radius:15px}
      @media(max-width:350px){.quote-compare .quote-row-grid{grid-template-columns:minmax(0,1fr)}}
    `}</style>
  </main>;
}
