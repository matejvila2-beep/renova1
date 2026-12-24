"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

const styles = ["Moderni", "Skandinavski", "Japandi", "Mediteranski", "Industrijski", "Minimalistički", "Klasični", "Rustikalni"];

export default function AI() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [style, setStyle] = useState("Moderni");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function chooseFile(next: File | null) {
    setFile(next);
    setResult("");
    setError("");
    setPreview(next ? URL.createObjectURL(next) : "");
  }

  async function visualize() {
    if (!file) {
      setError("Prvo dodaj fotografiju prostora.");
      return;
    }
    setLoading(true);
    setError("");
    setResult("");
    try {
      const supabase = createClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) throw new Error("Za korištenje AI Studija prvo se prijavi u RENOVA račun.");
      const body = new FormData();
      body.append("image", file);
      body.append("style", style);
      body.append("description", description);
      const response = await fetch("/api/ai/visualize", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Vizualizacija nije uspjela.");
      setResult(data.image);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dogodila se neočekivana greška.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <div className="wrap">
        <nav className="nav">
          <Link className="logo" href="/">RENOVA<span>.</span></Link>
          <Link href="/dashboard">Nadzorna ploča</Link>
        </nav>

        <header className="pagehead">
          <div className="eyebrow">RENOVA AI Studio</div>
          <h1>Vidi kako prostor može izgledati.</h1>
          <p className="muted">Učitaj fotografiju postojeće prostorije, odaberi stil i prepusti AI-ju da predloži novi izgled — uz očuvanje rasporeda i arhitekture prostora.</p>
        </header>

        <div className="grid2" style={{ alignItems: "start", gap: 22 }}>
          <section className="panel">
            <h2 style={{ fontFamily: "Manrope", marginTop: 0 }}>1. Tvoja prostorija</h2>
            <p className="muted">Odaberi jasnu fotografiju prostora. Podržani su JPG, PNG i WebP formati do 8 MB.</p>
            <label className="field" style={{ cursor: "pointer", border: "1px dashed #b9c8b9", borderRadius: 16, padding: 18, textAlign: "center" }}>
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Odabrana fotografija prostora" style={{ width: "100%", maxHeight: 320, objectFit: "contain", borderRadius: 10 }} />
              ) : (
                <span style={{ padding: "42px 10px", color: "#536b58" }}>
                  <strong style={{ display: "block", fontSize: 17 }}>＋ Dodaj fotografiju</strong>
                  <span className="muted">Klikni za odabir s uređaja</span>
                </span>
              )}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => chooseFile(e.target.files?.[0] || null)} style={{ display: "none" }} />
            </label>
            {file && <p className="muted" style={{ fontSize: 12 }}>{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>}

            <div className="form" style={{ marginTop: 22 }}>
              <div className="field">
                <label htmlFor="renova-style">2. Odaberi stil</label>
                <select id="renova-style" value={style} onChange={e => setStyle(e.target.value)}>
                  {styles.map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="renova-brief">3. Što želiš promijeniti?</label>
                <textarea id="renova-brief" value={description} onChange={e => setDescription(e.target.value)} maxLength={1200} placeholder="Npr. svijetli hrastov pod, bež zidovi, nova kuhinja bez gornjih elemenata, toplija rasvjeta..." />
              </div>
              <button onClick={visualize} disabled={loading || !file} style={{ opacity: loading || !file ? .65 : 1 }}>
                {loading ? "AI osmišljava tvoj prostor…" : "Izradi AI vizualizaciju"}
              </button>
              {error && <div className="notice error">{error}</div>}
              <p className="muted" style={{ fontSize: 12, margin: 0 }}>Svaka izrada koristi AI kredite. Fotografija se šalje AI servisu radi obrade; API ključ ostaje sigurno na serveru.</p>
            </div>
          </section>

          <section className="panel" style={{ minHeight: 420 }}>
            <h2 style={{ fontFamily: "Manrope", marginTop: 0 }}>Tvoja nova vizija</h2>
            {loading ? (
              <div style={{ padding: "80px 10px", textAlign: "center" }}>
                <div className="notice">RENOVA AI radi na tvojoj vizualizaciji. Ovo može potrajati do minute.</div>
              </div>
            ) : result ? (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={result} alt="AI vizualizacija renoviranog prostora" style={{ width: "100%", borderRadius: 14 }} />
                <a className="btn light" href={result} download="renova-ai-vizualizacija.png" style={{ marginTop: 14 }}>Preuzmi vizualizaciju</a>
              </div>
            ) : (
              <div style={{ minHeight: 320, display: "grid", placeItems: "center", textAlign: "center", background: "#f5f7f3", borderRadius: 14, padding: 24 }}>
                <div>
                  <div style={{ fontSize: 42, marginBottom: 12 }}>✦</div>
                  <strong>Ovdje će se pojaviti tvoja vizualizacija</strong>
                  <p className="muted">Odaberi fotografiju i stil pa pokreni izradu.</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
