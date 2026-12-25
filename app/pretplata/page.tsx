"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { parseProOffer, readBillingMode, stripeBillingLink } from "@/lib/renova-pro-checkout-display";
import type { ProOffer } from "@/lib/renova-pro-checkout-display";

type Audience = "client" | "contractor";
type Buyer = { kind: "checking" | "guest" | "other" | "unavailable" } | { kind: "contractor"; active: boolean };
const euro = new Intl.NumberFormat("hr-HR", { style: "currency", currency: "EUR" });

const freeFeatures = {
 contractor: ["Javni profil s uslugama i područjem rada", "Pregled upita i ručno sastavljanje ponuda", "Poruke i praćenje dogovorenih poslova"],
 client: ["Priprema projekta i slanje upita", "Pregled izvođača i pristiglih ponuda", "Poruke i praćenje radova"],
};

export default function Pretplata() {
 const [audience, setAudience] = useState<Audience>("contractor");
 const [materials, setMaterials] = useState(false);
 const [billingMode,setBillingMode]=useState<"disabled"|"test"|"live">("disabled");
 const [offer, setOffer] = useState<ProOffer | null>(null);
 const [buyer, setBuyer] = useState<Buyer>({ kind: "checking" });
 const [busy, setBusy] = useState<"checkout" | "portal" | "">("");
 const inFlight = useRef(false);
 const [billingNotice, setBillingNotice] = useState("");

 useEffect(() => {
  const request = new AbortController();
  const status = new URLSearchParams(location.search).get("checkout");
  if (status === "success") setBillingNotice("Povratak iz naplate sam po sebi ne potvrđuje pretplatu. Pristup se otvara nakon potvrde plaćanja.");
  else if (status === "cancel") setBillingNotice("Postupak je prekinut. Status pretplate možeš provjeriti na svom računu.");
  void (async () => {
   try {
    const response = await fetch("/api/billing/checkout", { cache: "no-store", signal: request.signal });
    const payload:unknown = response.ok ? await response.json() : null;
    const mode = readBillingMode(payload);
    if (mode === "disabled" || request.signal.aborted) return;
    setBillingMode(mode);
    setOffer(parseProOffer(payload));
    const db = createClient();
    const { data: sessionResult } = await db.auth.getSession();
    if (request.signal.aborted) return;
    if (!sessionResult.session) { setBuyer({ kind: "guest" }); return; }
    const { data: { user }, error: identityError } = await db.auth.getUser();
    if (request.signal.aborted) return;
    if (identityError || !user) { setBuyer({ kind: "unavailable" }); return; }
    const { data: profile, error: roleError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (request.signal.aborted) return;
    if (roleError || !profile) { setBuyer({ kind: "unavailable" }); return; }
    if (profile.role !== "contractor") { setBuyer({ kind: "other" }); return; }
    const { data: entitled, error } = await db.rpc("has_contractor_pro");
    if (request.signal.aborted) return;
    if (error || typeof entitled !== "boolean") { setBuyer({ kind: "unavailable" }); return; }
    setBuyer({ kind: "contractor", active: entitled });
    if (entitled && status === "success") setBillingNotice(mode === "test" ? "Testni Pro je aktivan." : "Pro je aktivan.");
   } catch { if (!request.signal.aborted) setBuyer({ kind: "unavailable" }); }
  })();
  return () => request.abort();
 }, []);

 async function openBilling(action: "checkout" | "portal") {
  if (billingMode === "disabled" || buyer.kind !== "contractor" || inFlight.current || (action === "checkout" && (!offer || buyer.active))) return;
  inFlight.current = true;
  setBusy(action);
  setBillingNotice("");
  try {
   const { data: { session } } = await createClient().auth.getSession();
   if (!session) { setBuyer({ kind: "unavailable" }); setBillingNotice("Prijava je istekla. Prijavi se ponovno."); return; }
   const response = await fetch("/api/billing/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(action === "checkout" ? { priceKey: "pro_month" } : {}),
    cache: "no-store",
   });
   const result: unknown = await response.json().catch(() => null);
   const url = response.ok && result && typeof result === "object" && "url" in result ? stripeBillingLink(result.url, action) : null;
   if (!url) {
    setBillingNotice(action === "portal" ? "Upravljanje pretplatom trenutačno nije dostupno za ovaj račun." : "Nismo otvorili Stripe naplatu. Provjeri stanje pretplate prije ponovnog pokušaja.");
    return;
   }
   window.location.assign(url);
  } catch {
   setBillingNotice("Stripe trenutačno nije dostupan. Provjeri stanje pretplate prije ponovnog pokušaja.");
  } finally { inFlight.current = false; setBusy(""); }
 }

 useEffect(() => {
  const sync = () => setAudience(new URLSearchParams(location.search).get("audience") === "client" ? "client" : "contractor");
  sync();
  window.addEventListener("popstate", sync);
  return () => window.removeEventListener("popstate", sync);
 }, []);

 function changeAudience(value: Audience) {
  setAudience(value);
  history.replaceState(history.state, "", value === "client" ? "/pretplata?audience=client" : "/pretplata");
 }

 const contractor = audience === "contractor";
 return (
  <main className="page"><div className="wrap">
   <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">Moj račun</Link></nav>
   <header className="pricing-hero">
    <p className="kicker">RENOVA / PAKETI</p>
    <h1>Što dobivaš s RENOVA-om?</h1>
    <p>Za osnovne upite i ponude ne trebaš pretplatu ni karticu.</p>
   </header>
   <div className="audience" role="group" aria-label="Prikaži pakete za">
    <button type="button" aria-pressed={contractor} onClick={() => changeAudience("contractor")}>Izvodim radove</button>
    <button type="button" aria-pressed={!contractor} onClick={() => changeAudience("client")}>Renoviram dom</button>
   </div>
   <section className="price-grid" aria-label={contractor ? "Paketi za izvođače" : "RENOVA za klijente"}>
    <article className="tier">
     <p className="kicker">DOSTUPNO SADA</p>
     <h2>Besplatno <span className="price">0 €</span></h2>
     <p>{contractor ? "Dovoljno za profil, prvi upit i prvu ponudu." : "Isplaniraj zahvat i prati dogovore na jednom mjestu."}</p>
     <ul>{freeFeatures[audience].map(feature => <li key={feature}>{feature}</li>)}</ul>
     <Link className="btn light" href={contractor ? "/prijava?role=contractor" : "/novi-projekt"}>{contractor ? "Izradi besplatan profil" : "Započni svoj projekt"}</Link>
    </article>
    {contractor && <article className="tier pro">
     <p className="kicker">{offer?.mode === "test" ? "TESTNI PRO · NEMA STVARNE NAPLATE" : offer?.mode === "live" ? "RENOVA PRO · MJESEČNA PRETPLATA" : "PRO U PRIPREMI · KUPOVNJA NIJE OTVORENA"}</p>
     <h2>Ponude bez prepisivanja</h2>
     <p>Često šalješ slične ponude? Spremi stavke kao svoj predložak. Za sljedeći posao promijeni količine, cijene i uvjete umjesto da počinješ ispočetka.</p>
     <ul><li>Privatni predlošci za radove koje ponavljaš</li><li>Kopija predloška kao početak nove ponude, bez mijenjanja izvornika</li><li>Radionica za ponude tvojim klijentima, i bez RENOVA upita</li><li>Ispis ili PDF koji dijeliš sam. Ništa se ne šalje samo.</li></ul>
     {!offer && billingMode === "disabled" ? <a className="btn lime" href="#primjer-predloska">Pogledaj primjer predloška</a> : <div className="billing-box">
      {offer ? <>
      <p className="offer-amount"><strong>{euro.format(offer.amountMinor / 100)}</strong> mjesečno{offer.mode === "test" ? " · testni iznos" : offer.taxTreatment === "inclusive" ? " · porez uključen" : " · bez primjenjivog poreza"}</p>
      <p>{offer.mode === "test" ? "Koristi samo testne kartice." : "Pretplata se obnavlja mjesečno. Prije potvrde provjeri konačni iznos u Stripeu. Otkaži kroz upravljanje pretplatom."}</p>
      </> : <p>Nova kupnja je trenutačno nedostupna.</p>}
      {buyer.kind === "checking" && <p role="status">Provjeravamo račun…</p>}
      {offer && buyer.kind === "guest" && <Link className="btn lime" href="/prijava?role=contractor&next=%2Fpretplata">Prijavi se kao izvođač</Link>}
      {buyer.kind === "other" && <p>Pro je namijenjen izvođačima. Račun klijenta ostaje besplatan.</p>}
      {buyer.kind === "unavailable" && <p>Ne možemo provjeriti račun. Osvježi stranicu ili se ponovno prijavi.</p>}
      {buyer.kind === "contractor" && <>
       {buyer.active ? <Link className="btn lime" href="/ponude-radionica">Otvori ponude</Link> : offer ? <button className="btn lime" type="button" disabled={Boolean(busy)} onClick={() => void openBilling("checkout")}>{busy === "checkout" ? "Otvaram…" : offer.mode === "test" ? "Pokreni testni checkout" : "Nastavi na Stripe naplatu"}</button> : null}
       <button className="manage" type="button" disabled={Boolean(busy)} onClick={() => void openBilling("portal")}>{busy === "portal" ? "Otvaram…" : "Upravljaj pretplatom"}</button>
      </>}
      <a className="example-link" href="#primjer-predloska">Pogledaj primjer predloška</a>
     </div>}
    </article>}
   </section>
   {contractor && billingNotice && <p className="notice" role="status">{billingNotice}</p>}
   {contractor && <section id="primjer-predloska" className="demo" aria-labelledby="example-title">
    <div><p className="kicker">INTERAKTIVNI PRIMJER · NE SPREMA SE</p><h2 id="example-title">Jedan predložak, dvije varijante ponude</h2><p className="muted">Na primjeru vidi što se mijenja kad klijent nabavlja pločice ili kad ih nudiš ti. Ovo nije stvarna ponuda ni procjena cijene.</p></div>
    <div className="sample">
     <label className="option"><input type="checkbox" checked={materials} onChange={event => setMaterials(event.target.checked)} /> Uključi i nabavu pločica</label>
     <div aria-live="polite">
      <h3>Keramika u kupaonici · primjer</h3>
      <ul><li>Priprema podloge i postavljanje pločica</li><li>Fugiranje i završno čišćenje</li><li>{materials ? "Nabava pločica prema dogovorenom modelu" : "Pločice nabavlja klijent"}</li></ul>
     </div>
    </div>
   </section>}
   <section className="faq" aria-labelledby="plan-faq">
    <h2 id="plan-faq">Česta pitanja</h2>
    <details><summary>Treba li mi pretplata za upit ili običnu ponudu?</summary><p>Ne. Klijenti mogu poslati upit, a izvođači sastaviti i poslati ponudu ručno bez pretplate.</p></details>
    {contractor && <>
     <details><summary>Dobivam li više upita ako uzmem Pro?</summary><p>Ne. Pro je alat za pripremu ponuda, a ne kupnja upita, boljeg mjesta u imeniku ili zajamčenog posla.</p></details>
     <details><summary>Kada mogu kupiti Pro?</summary><p>{offer?.mode === "live" ? "Iznos i obnova prikazani su iznad. Konačni iznos provjeri prije potvrde u Stripeu." : "Paket još nije u prodaji. Cijena, obnova i način otkazivanja bit će vidljivi prije plaćanja."}</p></details>
    </>}
    <details><summary>Jesu li radovi uključeni u cijenu RENOVA-e?</summary><p>Ne. Opseg, cijenu i uvjete radova dogovaraš izravno s drugom stranom.</p></details>
   </section>
  </div>
   <style jsx>{`
    .pricing-hero{margin:clamp(20px,5vw,56px) 0 18px;padding:clamp(20px,5vw,54px);background:#173d2e;border-radius:22px;color:#f8fff8}
    .pricing-hero h1{color:inherit;font-size:clamp(1.95rem,6vw,4rem);line-height:1.04;letter-spacing:-.04em;margin:.22em 0}
    .pricing-hero p:last-child{margin-bottom:0}
    .kicker{color:#315d42;font-size:.73rem;font-weight:800;letter-spacing:.1em;margin:0}
    .pricing-hero .kicker,.pro .kicker{color:#dbf78b}
    .audience{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-width:440px;margin-bottom:16px}
    .audience button{min-height:44px;background:white;color:#214931;border:1px solid #809b88;box-shadow:none;padding:6px;white-space:normal}
    .audience button[aria-pressed=true]{background:#214931;color:#fff}
    .audience button:focus-visible,summary:focus-visible,.option input:focus-visible{outline:2px solid #237043;outline-offset:3px}
    .price-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px}
    .tier{border:1px solid #dfe8df;border-radius:20px;background:white;padding:clamp(17px,4vw,36px);display:flex;flex-direction:column;align-items:flex-start}
    .tier h2{color:inherit;margin:8px 0 0}.tier ul,.sample ul{line-height:1.55;padding-left:1.2em}.tier li+li,.sample li+li{margin-top:5px}
    .tier :global(.btn){min-height:44px;margin-top:auto;white-space:normal;text-align:center}
    .pro{background:#234d39;color:white;border-color:#234d39}
    .billing-box{width:100%;margin-top:auto}.offer-amount{margin:.5em 0;line-height:1.55}.offer-amount strong{font-size:1.35rem}
    .billing-box .manage{display:block;color:white;background:transparent;text-decoration:underline;border:1px solid #9eb4a7;margin-top:8px;min-height:44px}
    .example-link{display:block;color:#f1ffe2;text-decoration:underline;text-underline-offset:3px;margin-top:10px;padding:8px 0}
    .price{white-space:nowrap;font-size:.8em;margin-left:.35em}
    .demo{scroll-margin-top:24px;padding:clamp(16px,4vw,32px);background:#edf5eb;border-radius:20px;margin-top:24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px}
    .demo h2{margin:.4em 0}.sample{background:white;border:1px solid #dfe8df;border-radius:14px;padding:14px}
    .sample h3{margin:10px 0 0}.sample ul{margin:.5em 0 0}.option{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:700;cursor:pointer}
    .option input{width:20px;height:20px;flex:none;accent-color:#234d39}
    .faq{margin:26px 0 48px}.faq details{border-bottom:1px solid #dce5dc;padding:8px 0}.faq summary{cursor:pointer;min-height:44px;padding:10px 0;font-weight:700}
    .faq details p{margin:4px 0 12px}
   `}</style>
  </main>
 );
}
