"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const CONSENT_KEY = "renova_analytics_consent_v1";

export default function AnalyticsConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) setVisible(true);
    } catch {
      setVisible(false);
    }
  }, []);

  function choose(accepted: boolean) {
    try {
      localStorage.setItem(CONSENT_KEY, accepted ? "accepted" : "rejected");
      setVisible(false);
      if (accepted) window.dispatchEvent(new Event("renova-analytics-consent"));
    } catch {
      setVisible(false);
    }
  }

  if (!visible) return null;

  return (
    <aside className="analytics-consent" role="dialog" aria-modal="false" aria-labelledby="analytics-consent-title">
      <div className="analytics-consent-copy">
        <strong id="analytics-consent-title">Tvoja privatnost nam je važna</strong>
        <p>Obavezni tehnički elementi omogućuju rad stranice. Uz tvoju privolu možemo bilježiti anonimnu statistiku posjeta kako bismo poboljšali RENOVU. Analitika nije uvjet za korištenje stranice.</p>
        <Link href="/privatnost">Pročitaj obavijest o privatnosti</Link>
      </div>
      <div className="analytics-consent-actions">
        <button type="button" className="analytics-consent-reject" onClick={() => choose(false)}>Samo nužno</button>
        <button type="button" onClick={() => choose(true)}>Prihvaćam analitiku</button>
      </div>
    </aside>
  );
}
