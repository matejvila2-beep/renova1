"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ResetLozinke() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (password.length < 8) {
      setMessage("Lozinka mora imati najmanje 8 znakova.");
      return;
    }
    if (password !== confirmation) {
      setMessage("Lozinke se ne podudaraju.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      setMessage("Lozinka je uspješno promijenjena. Sada se možeš prijaviti novom lozinkom.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Lozinku trenutačno nije moguće promijeniti. Zatraži novu poveznicu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <div className="wrap">
        <nav className="nav">
          <Link className="logo" href="/">RENOVA<span>.</span></Link>
          <Link href="/prijava?mode=login">← Prijava</Link>
        </nav>
        <section className="auth">
          <div className="panel">
            <div className="eyebrow">Sigurnost računa</div>
            <h1>Postavi novu lozinku.</h1>
            <p className="muted">Odaberi novu lozinku za svoj RENOVA račun. Preporučujemo jedinstvenu lozinku koju ne koristiš na drugim stranicama.</p>
            {!done ? (
              <form className="form" onSubmit={submit}>
                <div className="field">
                  <label htmlFor="new-password">Nova lozinka</label>
                  <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="confirm-password">Ponovi novu lozinku</label>
                  <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                </div>
                <button disabled={busy}>{busy ? "Spremam…" : "Spremi novu lozinku"}</button>
              </form>
            ) : (
              <Link className="btn" href="/dashboard">Nastavi u RENOVA-u</Link>
            )}
            {message && <div className="notice" role="status" aria-live="polite" style={{ marginTop: 16 }}>{message}</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
