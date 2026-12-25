"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    const checkConsent = () => {
      try {
        setConsent(localStorage.getItem("renova_analytics_consent_v1") === "accepted");
      } catch {
        setConsent(false);
      }
    };
    checkConsent();
    window.addEventListener("renova-analytics-consent", checkConsent);
    window.addEventListener("storage", checkConsent);
    return () => {
      window.removeEventListener("renova-analytics-consent", checkConsent);
      window.removeEventListener("storage", checkConsent);
    };
  }, []);

  useEffect(() => {
    if (!consent || !pathname || pathname.startsWith("/admin") || pathname.startsWith("/auth") || pathname.startsWith("/prijava") || pathname.startsWith("/reset-lozinke")) return;
    try {
      let sessionId = sessionStorage.getItem("renova_analytics_session_v1");
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        sessionStorage.setItem("renova_analytics_session_v1", sessionId);
      }
      let referrerHost: string | null = null;
      try {
        referrerHost = document.referrer ? new URL(document.referrer).hostname : null;
      } catch {}
      const width = window.innerWidth;
      const deviceType = width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop";
      void createClient().from("site_pageviews").insert({
        session_id: sessionId,
        path: pathname.slice(0, 200),
        referrer_host: referrerHost,
        device_type: deviceType,
      });
    } catch {
      // Analytics must never interrupt the visitor's navigation.
    }
  }, [pathname, consent]);

  return null;
}
