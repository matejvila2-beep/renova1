"use client";

import Link from "next/link";
import ClientPlanner from "./client-planner";
import { useEffect, useState } from "react";
import { createClient } from "../../lib/supabase/client";

const roomTypes = ["Dnevni boravak", "Kuhinja", "Kupaonica", "Spavaća soba", "Hodnik", "Blagovaonica", "Radna soba", "Cijeli stan / kuća", "Vanjski prostor"];

const styles = ["Moderni", "Skandinavski", "Japandi", "Mediteranski", "Industrijski", "Minimalistički", "Klasični", "Rustikalni"];

type ProjectOption = { id: string; title: string; city: string };

export default function AI() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [style, setStyle] = useState("Moderni");
  const [roomType, setRoomType] = useState("Dnevni boravak");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [saving, setSaving] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);
  const [studio, setStudio] = useState<"checking"|"available"|"unavailable"|"error">("checking");
  const [accessFailed, setAccessFailed] = useState(false);
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const [canGenerateImages, setCanGenerateImages] = useState(false);

  useEffect(() => {
    let active = true;
    setStudio("checking");setAccessChecked(false);setAccessFailed(false);setCanGenerateImages(false);
    async function loadProjects() {
      const response = await fetch("/api/ai/visualize", { method:"GET", cache:"no-store" });
      const status = await response.json();
      if(!active)return;
      if(!response.ok||typeof status?.available!=="boolean"){setStudio("error");return;}
      setStudio(status.available?"available":"unavailable");
      if(!status.available)return;
      const supabase = createClient();
      const { data: { user }, error:authError } = await supabase.auth.getUser();
      if(!active)return;
      if(authError&&authError.name!=="AuthSessionMissingError"&&authError.status!==401){setAccessFailed(true);setAccessChecked(true);return;}
      if (!user) { setSignedIn(false); setAccessChecked(true); return; }
      setSignedIn(true);
      const { data: subscription, error: subscriptionError } = await supabase
        .from("contractor_subscriptions")
        .select("plan,status")
        .eq("contractor_id", user.id)
        .maybeSingle();
      if(!active)return;
      if(subscriptionError){setAccessFailed(true);setAccessChecked(true);return;}
      setCanGenerateImages(
        ["start", "pro", "business"].includes(subscription?.plan || "") &&
        subscription?.status === "active"
      );
      setAccessChecked(true);
      const { data: memberships } = await supabase
        .from("project_members")
        .select("project_id")
        .eq("user_id", user.id);
      const ids = Array.from(new Set((memberships || []).map((item: { project_id: string }) => item.project_id)));
      if (!ids.length) return;
      const { data } = await supabase
        .from("projects")
        .select("id,title,city")
        .in("id", ids)
        .order("created_at", { ascending: false });
      if (active && data) {
        setProjects(data as ProjectOption[]);
        setSelectedProject(data[0]?.id || "");
      }
    }
    loadProjects().catch(() => { if (active) setStudio("error"); });
    return () => { active = false; };
  }, [accessAttempt]);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function chooseFile(next: File | null) {
    setResult("");
    setSuccess("");
    if (next && !["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
      setFile(null);
      setPreview("");
      setError("Odaberi JPG, PNG ili WebP fotografiju.");
      return;
    }
    if (next && (next.size < 1 || next.size > 8 * 1024 * 1024)) {
      setFile(null);
      setPreview("");
      setError("Fotografija mora biti veća od 0 i ne smije prelaziti 8 MB.");
      return;
    }
    setFile(next);
    setError("");
    setPreview(next ? URL.createObjectURL(next) : "");
  }

  async function visualize() {
    if (studio!=="available"||!canGenerateImages) {
      setError("Izrada vizualizacije trenutačno nije dostupna ovom računu.");
      return;
    }
    if (!file) {
      setError("Prvo dodaj fotografiju prostora.");
      return;
    }
    setLoading(true);
    setError("");
    setSuccess("");
    setResult("");
    try {
      const supabase = createClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) throw new Error("Za korištenje AI Studija prvo se prijavi u RENOVA račun.");
      const body = new FormData();
      body.append("image", file);
      body.append("style", style);
      body.append("roomType", roomType);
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

  async function saveToProject() {
    if (!result || !selectedProject) {
      setError("Odaberi projekt u koji želiš spremiti vizualizaciju.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    const supabase = createClient();
    let uploadedPath = "";
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Prijava je istekla. Prijavi se ponovno.");
      const blob = await fetch(result).then(response => response.blob());
      if (blob.size < 1 || blob.size > 10 * 1024 * 1024) {
        throw new Error("Generirana slika prelazi dopuštenih 10 MB za fotografije projekta.");
      }
      const projectId = selectedProject;
      const project = projects.find(item => item.id === projectId);
      if (!project) throw new Error("Odabrani projekt više nije dostupan.");
      uploadedPath = `${projectId}/${crypto.randomUUID()}-ai-vizualizacija.png`;
      const { error: uploadError } = await supabase.storage
        .from("project-photos")
        .upload(uploadedPath, blob, { contentType: blob.type || "image/png", upsert: false });
      if (uploadError) throw uploadError;
      const details = [`Prostor: ${roomType}`, `AI stil: ${style}`, description.trim()].filter(Boolean).join(" · ");
      const { error: updateError } = await supabase.from("project_updates").insert({
        project_id: projectId,
        author_id: user.id,
        title: `RENOVA AI vizualizacija — ${roomType} · ${style}`,
        body: details || "AI vizualizacija prostora spremljena u projekt.",
        photo_paths: [uploadedPath],
      });
      if (updateError) throw updateError;
      setSuccess(`Vizualizacija je spremljena u projekt „${project.title}”. Pronaći ćeš je u fotografijama i napretku projekta.`);
    } catch (e) {
      if (uploadedPath) await supabase.storage.from("project-photos").remove([uploadedPath]);
      setError(e instanceof Error ? e.message : "Nije moguće spremiti vizualizaciju u projekt.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page">
      <div className="wrap">
        <nav className="nav">
          <Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link>
          <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}><Link href="/dashboard">Moje renovacije</Link><Link href="/inspiracija">Inspiracija</Link></div>
        </nav>

        {process.env.NEXT_PUBLIC_RENOVA_CLIENT_AI_PLAN_TEST_UI === "true" && <ClientPlanner/>}
        <header className="pagehead">
          <div className="eyebrow">RENOVA AI Studio</div>
          <h1>Vidi kako prostor može izgledati.</h1>
          <p className="muted">{studio==="available"&&canGenerateImages?"Odaberi fotografiju prostora i stil za prijedlog novog izgleda. Vizualizacija nije tehnički plan.":"Pripremi ideje i okvirni budžet za svoju renovaciju."}</p>
        </header>

        {studio==="checking" ? (
          <div className="panel" role="status">Provjeravam dostupnost AI Studija…</div>
        ) : studio==="unavailable" ? (
          <section className="panel" aria-labelledby="ai-availability">
            <h2 id="ai-availability">AI Studio trenutačno nije dostupan</h2>
            <p className="muted">Za pripremu renovacije možeš pregledati ideje ili sastaviti okvirni budžet. Za to ne trebaš učitavati fotografije.</p>
            <div style={{display:"flex",gap:12,flexWrap:"wrap"}}><Link className="btn" href="/inspiracija">Pogledaj inspiraciju</Link><Link className="btn light" href="/kalkulator">Otvori kalkulator</Link></div>
          </section>
        ) : studio==="error" || accessFailed ? (
          <div className="panel"><p role="alert">Dostupnost AI Studija nije potvrđena. Pokušaj ponovno.</p><button type="button" className="light" onClick={()=>setAccessAttempt(x=>x+1)}>Pokušaj ponovno</button></div>
        ) : !accessChecked ? (
          <div className="panel" role="status">Provjeravam pristup tvog računa…</div>
        ) : !canGenerateImages ? (
          <section className="panel">
            <h2>{signedIn?"Izrada vizualizacije nije dostupna ovom računu":"Prijavi se za provjeru pristupa"}</h2>
            <p className="muted">{signedIn?"Ideje za prostor i kalkulator troškova ostaju dostupni bez AI vizualizacije.":"Nakon prijave vratit ćeš se u Studio, gdje možeš provjeriti pristup svog računa."}</p>
            {signedIn?<Link className="btn" href="/inspiracija">Pogledaj inspiraciju</Link>:<Link className="btn" href="/prijava?next=%2Fai">Prijavi se ↗</Link>}
          </section>
        ) : (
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
                <label htmlFor="renova-room">2. Koji prostor uređuješ?</label>
                <select id="renova-room" value={roomType} onChange={e => setRoomType(e.target.value)}>{roomTypes.map(item => <option key={item} value={item}>{item}</option>)}</select>
              </div>
              <div className="field">
                <label htmlFor="renova-style">3. Odaberi stil</label>
                <select id="renova-style" value={style} onChange={e => setStyle(e.target.value)}>
                  {styles.map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="renova-brief">4. Što želiš promijeniti?</label>
                <textarea id="renova-brief" value={description} onChange={e => setDescription(e.target.value)} maxLength={1200} placeholder="Npr. svijetli hrastov pod, bež zidovi, nova kuhinja bez gornjih elemenata, toplija rasvjeta..." />
              </div>
              <button onClick={visualize} disabled={loading || !file} style={{ opacity: loading || !file ? .65 : 1 }}>
                {loading ? "AI osmišljava tvoj prostor…" : "Izradi AI vizualizaciju"}
              </button>
              {error && <div className="notice error" role="alert" aria-live="assertive">{error}</div>}
              {success && <div className="notice">{success}</div>}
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
                <img src={result} alt={`AI vizualizacija: ${roomType} u stilu ${style}`} style={{ width: "100%", borderRadius: 14 }} />
                <a className="btn light" href={result} download="renova-ai-vizualizacija.png" style={{ marginTop: 14 }}>Preuzmi vizualizaciju</a>
                <div className="form" style={{ marginTop: 22 }}>
                  <div className="field">
                    <label htmlFor="renova-save-project">Spremi vizualizaciju u projekt</label>
                    <select id="renova-save-project" value={selectedProject} onChange={e => setSelectedProject(e.target.value)} disabled={!projects.length || saving}>
                      {projects.length ? projects.map(project => <option key={project.id} value={project.id}>{project.title} · {project.city}</option>) : <option value="">Nema dostupnih projekata</option>}
                    </select>
                  </div>
                  <button onClick={saveToProject} disabled={!projects.length || saving || !selectedProject}>
                    {saving ? "Spremam u projekt…" : "Spremi u projekt"}
                  </button>
                  {!projects.length && <p className="muted">Za spremanje vizualizacije prvo pokreni projekt ili se pridruži postojećem projektu.</p>}
                </div>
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
        )}
      </div>
    </main>
  );
}
