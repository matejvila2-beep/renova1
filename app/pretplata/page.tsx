"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Audience = "client" | "contractor";

const contractorFree = ["Javni profil i fotografije radova","Primanje upita i slanje osnovnih ponuda","Komunikacija s klijentima"];
const clientFree = ["Pokretanje projekta i slanje upita","Pregled profila izvođača","Osnovna usporedba ponuda i praćenje projekta"];
const contractorPro = ["Brendirane ponude s vlastitim logotipom","Predlošci koje možeš ponovno upotrijebiti","Status ponuda i podsjetnici za odgovor"];
const clientReview = ["Što je uključeno u cijenu, a što nedostaje","Koje stavke treba razjasniti s izvođačem","Pitanja o rokovima, jamstvu i plaćanju"];

export default function Pretplata() {
  const [audience, setAudience] = useState<Audience>("contractor");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "checkout" | "portal">("");
  const [testCheckout, setTestCheckout] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("audience") === "client") setAudience("client");
    if (params.get("checkout") === "success") setNotice("Vratio si se iz testnog Stripe Checkouta. Status paketa ažurira se tek nakon Stripe potvrde.");
    if (params.get("checkout") === "cancel") setNotice("Testni checkout nije dovršen.");
    const controller = new AbortController();
    fetch("/api/billing/checkout", { cache: "no-store", signal: controller.signal })
      .then(async (response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted) setTestCheckout(result?.testCheckout === true); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  function changeAudience(value: Audience) {
    setAudience(value);
    const url = new URL(window.location.href);
    url.searchParams.set("audience", value);
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }

  async function openBilling(action: "checkout" | "portal") {
    if (!testCheckout || busy) return;
    setBusy(action);
    setNotice("");
    try {
      const db = createClient();
      const { data: { session } } = await db.auth.getSession();
      if (!session) {
        window.location.assign("/prijava?role=contractor&next=" + encodeURIComponent("/pretplata?audience=contractor"));
        return;
      }
      const response = await fetch("/api/billing/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify(action === "checkout" ? { priceKey: "pro_month" } : {}),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.url !== "string") {
        setNotice(result?.error || "Stripe trenutačno nije dostupan.");
        return;
      }
      window.location.assign(result.url);
    } catch {
      setNotice("Stripe trenutačno nije dostupan.");
    } finally {
      setBusy("");
    }
  }

  const contractor = audience === "contractor";
  return <main className="page pricing-root"><div className="wrap">
    <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">Moj račun</Link></nav>
    <header className="pricing-hero">
      <div className="pricing-kicker">RENOVA / PAKETI</div>
      <h1>Osnovno je besplatno.<br/>Dodatno kad ti zatreba.</h1>
      <p>Slanje upita i osnovne ponude ne traže pretplatu ni karticu.</p>
    </header>
    <div className="pricing-tabs" role="group" aria-label="Prikaži pakete za">
      <button type="button" aria-pressed={!contractor} onClick={() => changeAudience("client")}>Renoviram dom</button>
      <button type="button" aria-pressed={contractor} onClick={() => changeAudience("contractor")}>Izvodim radove</button>
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    <section className="pricing-grid" aria-label={contractor ? "Paketi za izvođače" : "Paketi za klijente"}>
      <article className="price-card">
        <p className="pricing-kicker">DOSTUPNO SADA</p>
        <h2>Besplatno</h2>
        <p className="price">0 €</p>
        <p>Bez kartice i bez mjesečne naknade.</p>
        <ul>{(contractor ? contractorFree : clientFree).map((text) => <li key={text}>{text}</li>)}</ul>
        <Link className="btn light pricing-cta" href={contractor ? "/prijava?role=contractor" : "/novi-projekt"}>{contractor ? "Izradi profil izvođača" : "Pokreni projekt"} ↗</Link>
      </article>
      <article className="price-card price-card-pro">
        <p className="pricing-kicker">{contractor && testCheckout ? "STRIPE · TESTNA NAPLATA" : "U PRIPREMI · NE MOŽE SE KUPITI"}</p>
        <h2>{contractor ? "RENOVA Pro" : "Provjera ponude"}</h2>
        {contractor && testCheckout ? <p className="price">9,99 € <span>/ mjesečno u testu</span></p> : <p className="price">{contractor ? "Mjesečni paket" : "Jednokratno"}</p>}
        <p>{contractor ? "Manje prepisivanja i jasniji pregled razgovora o ponudama, i za klijente koje sam dovedeš." : "Pomoć da razumiješ jednu ponudu prije odluke. Bez mjesečne pretplate."}</p>
        <ul>{(contractor ? contractorPro : clientReview).map((text) => <li key={text}>{text}</li>)}</ul>
        {contractor && testCheckout ? <div className="billing-actions">
          <button type="button" className="btn lime pricing-cta" disabled={Boolean(busy)} onClick={() => void openBilling("checkout")}>{busy === "checkout" ? "Otvaram…" : "Otvori testni checkout ↗"}</button>
          <button type="button" className="btn light pricing-cta" disabled={Boolean(busy)} onClick={() => void openBilling("portal")}>{busy === "portal" ? "Otvaram…" : "Upravljaj testnom pretplatom"}</button>
          <small>Samo testne kartice. Nema stvarne naplate.</small>
        </div> : <p className="pricing-note">Ovo su planirane mogućnosti. {contractor ? "Cijena za stvarno lansiranje nije zaključana." : "Cijena i način provjere bit će objavljeni prije kupnje."}</p>}
      </article>
    </section>
    <section className="pricing-faq" aria-label="Česta pitanja">
      <h2>Što ostaje besplatno?</h2>
      <details><summary>Mogu li poslati upit ili odgovoriti bez pretplate?</summary><p>Da. Pokretanje projekta, slanje upita i osnovne ponude nisu iza pretplate.</p></details>
      <details><summary>Je li cijena radova dio pretplate?</summary><p>Ne. Paketi se odnose na RENOVA alate. Cijenu i uvjete radova dogovaraš s izvođačem.</p></details>
    </section>
  </div>
  <style jsx>{`
    .pricing-root{padding-bottom:50px}
    .pricing-hero{margin:clamp(22px,6vw,65px) 0 20px;background:#173d2e;color:#fff;padding:clamp(20px,5vw,58px);border-radius:24px}
    .pricing-hero h1{color:#fff;font-size:clamp(2rem,6vw,4.2rem);line-height:1.04;letter-spacing:-.05em;margin:.2em 0}
    .pricing-hero p{color:#dfece4;margin-bottom:0}
    .pricing-kicker{font-size:.72rem;letter-spacing:.13em;font-weight:800;margin:0;color:#315d42}
    .pricing-hero .pricing-kicker,.price-card-pro .pricing-kicker{color:#dbf78b}
    .pricing-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-width:480px;margin:0 0 18px}
    .pricing-tabs button{min-height:44px;background:white;color:#234d39;border:1px solid #90ab99;box-shadow:none;padding:6px;white-space:normal}
    .pricing-tabs button[aria-pressed=true]{color:#fff;background:#24513d}
    .pricing-tabs button:focus-visible,summary:focus-visible{outline:2px solid #428357;outline-offset:3px}
    .pricing-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
    .price-card{border:1px solid #dfe8df;border-radius:20px;background:#fff;padding:clamp(18px,4vw,36px);display:flex;flex-direction:column;align-items:flex-start;min-width:0}
    .price-card-pro{background:#234d39;color:#fff;border-color:#234d39}
    .price-card h2{margin:.5em 0 .1em;color:inherit}
    .price{font-size:clamp(1.35rem,3vw,2.1rem);font-weight:780;line-height:1.18;margin:.2em 0}
    .price span{font-size:.8rem;font-weight:550}
    .price-card p:not(.price):not(.pricing-kicker){line-height:1.55}
    .price-card ul{margin:.4em 0 1.3em;padding-left:1.25em;line-height:1.6;flex:1}
    .price-card li+li{margin-top:5px}
    .pricing-note{color:#e1ece4;border-top:1px solid #6b947c;width:100%;padding-top:12px;margin:0}
    .pricing-grid :global(.pricing-cta){min-height:44px;white-space:normal;text-align:center;max-width:100%}
    .billing-actions{display:grid;gap:8px;align-items:start}
    .pricing-faq{margin:26px 0}
    .pricing-faq details{border-bottom:1px solid #dce5dc;padding:10px 0}
    .pricing-faq summary{cursor:pointer;min-height:36px;font-weight:650;padding:7px 0}
    .pricing-faq details p{margin:6px 0 10px;color:#516455}
    @media(max-width:680px){.pricing-grid{grid-template-columns:minmax(0,1fr)}.pricing-grid :global(.pricing-cta){width:100%}}
  `}</style>
  </main>;
}
