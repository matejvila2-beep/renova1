"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ConnectStatus = {
  enabled?: boolean;
  connected?: boolean;
  onboardingStatus?: string;
  transferStatus?: string;
  payoutsEnabled?: boolean;
  detailsSubmitted?: boolean;
  requirementsDue?: string[];
  displayName?: string;
  message?: string;
  error?: string;
};

export default function StripeConnectCard() {
  const [status, setStatus] = useState<ConnectStatus>({});
  const [entityType, setEntityType] = useState<"company" | "individual">("company");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const db = createClient();
    const { data: { session } } = await db.auth.getSession();
    if (!session) {
      setStatus({ enabled: false, message: "Prijavi se za povezivanje Stripe računa." });
      setLoading(false);
      return;
    }
    const response = await fetch("/api/stripe/connect/status", {
      headers: { Authorization: "Bearer " + session.access_token },
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    setStatus(result);
    setLoading(false);
    if (!response.ok && result.error) setNotice(result.error);
  }, []);

  useEffect(() => {
    void refresh();
    const query = new URLSearchParams(window.location.search);
    if (query.get("stripe") === "return") setNotice("Vratio si se sa Stripea. Provjeravamo status verifikacije.");
    if (query.get("stripe") === "refresh") setNotice("Stripe traži nastavak verifikacije. Pokreni postupak ponovno.");
  }, [refresh]);

  async function startOnboarding() {
    setBusy(true);
    setNotice("");
    try {
      const db = createClient();
      const { data: { session } } = await db.auth.getSession();
      if (!session) throw new Error("Prijavi se ponovno.");
      const response = await fetch("/api/stripe/connect/onboard", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + session.access_token,
        },
        body: JSON.stringify({ entityType }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.url !== "string") throw new Error(result.error || "Ne mogu otvoriti Stripe verifikaciju.");
      window.location.href = result.url;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Ne mogu pokrenuti Stripe povezivanje.");
      setBusy(false);
    }
  }

  return <section className="section">
    <div className="panel">
      <div className="eyebrow">Sigurna naplata i isplate</div>
      <h2 style={{ marginTop: 6 }}>Stripe račun izvođača</h2>
      <p className="muted">Poveži svoj Stripe račun kako bi, nakon aktivacije plaćanja u RENOVA-i, mogao primati isplate za ugovorene faze radova. Podatke za verifikaciju unosiš izravno u Stripe.</p>
      {loading ? <p className="muted">Provjeravam Stripe status…</p> : <>
        {status.enabled === false && <div className="notice" role="status">{status.message || "Stripe Connect još nije aktiviran."}</div>}
        {status.connected && <div className="notice" role="status">
          <strong>{status.displayName || "Stripe račun"}</strong>
          <div>Status: {status.onboardingStatus === "enabled" ? "Verificiran za prijenos sredstava" : status.onboardingStatus === "restricted" ? "Potrebna dodatna provjera" : "Verifikacija u tijeku"}</div>
          <div>Isplate na bankovni račun: {status.payoutsEnabled ? "aktivne" : "još nisu aktivne"}</div>
          {!!status.requirementsDue?.length && <p>Stripe još traži: {status.requirementsDue.join(", ")}</p>}
          <button type="button" className="light" onClick={() => void refresh()}>Osvježi status</button>
        </div>}
        {status.enabled && !status.connected && <div className="form">
          <div className="field">
            <label htmlFor="stripe-entity-type">Vrsta registracije</label>
            <select id="stripe-entity-type" value={entityType} onChange={event => setEntityType(event.target.value === "individual" ? "individual" : "company")}>
              <option value="company">Obrt ili tvrtka</option>
              <option value="individual">Fizička osoba</option>
            </select>
          </div>
          <button type="button" disabled={busy} onClick={() => void startOnboarding()}>{busy ? "Otvaram Stripe…" : "Poveži Stripe račun ↗"}</button>
        </div>}
      </>}
      {notice && <p className="notice" role="status">{notice}</p>}
      <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>Trenutačna integracija koristi Stripe testno okruženje. Ovaj status nije potvrda da su stvarne isplate aktivne.</p>
    </div>
  </section>;
}
