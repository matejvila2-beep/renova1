"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const status = "Ako adresa čeka potvrdu i zahtjev je prihvaćen, stići će nova poruka. Pričekaj nekoliko minuta i provjeri neželjenu poštu.";

export default function SignupResendForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<"idle" | "busy" | "done">("idle");
  const signIn = "/prijava?" + new URLSearchParams({ mode: "login", next });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "idle") return;
    setPhase("busy");
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", next);
      await createClient().auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: callback.href } });
    } catch {
      // The public response must not disclose whether the address or account exists.
    } finally {
      setPhase("done");
    }
  }

  return <main style={{ maxWidth: 480, margin: "40px auto", padding: "20px" }}>
    <p>RENOVA</p>
    <h1>Nova poveznica za potvrdu</h1>
    <p>Ovu poveznicu nismo mogli potvrditi. Ako račun još nije potvrđen, zatraži novu poruku i otvori je u istom pregledniku.</p>
    <form onSubmit={submit} style={{ display: "grid", gap: 12, margin: "20px 0" }}>
      <label htmlFor="signup-resend-email">E-mail adresa računa</label>
      <input id="signup-resend-email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); setPhase("idle"); }} readOnly={phase === "busy"} style={{ padding: 12, border: "1px solid currentColor", borderRadius: 8 }} />
      <button type="submit" disabled={phase !== "idle"} style={{ background: "#0b533c", color: "white", minHeight: 44, padding: "10px 16px", borderRadius: 8 }}>{phase === "busy" ? "Samo trenutak…" : "Pošalji novu poveznicu"}</button>
    </form>
    <p role="status">{phase === "done" ? status : ""}</p>
    <Link href={signIn}>Natrag na prijavu</Link>
  </main>;
}
