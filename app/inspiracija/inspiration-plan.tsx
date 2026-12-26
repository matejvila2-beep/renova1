"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

const endpoint = "/api/inspiration/premium/plan";
const rooms = { bathroom: "Kupaonica", kitchen: "Kuhinja", "living-room": "Dnevni boravak" } as const;
const scopes = { refresh: "Osvježenje postojećeg prostora", renovation: "Veća renovacija" } as const;
type Room = keyof typeof rooms;
type Scope = keyof typeof scopes;
type Status = "unavailable" | "guest" | "locked" | "ready";
type Phase = { title: string; steps: string[]; materials: string[]; verify: string[] };
type Plan = { title: string; phases: Phase[]; note: string };

function words(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 1200;
}
function list(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 12 && value.every(words);
}
function parsePlan(value: unknown, room: Room, scope: Scope): Plan | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string,unknown>;
  if (item.status !== "ready" || item.room !== room || item.scope !== scope || !words(item.title) || !words(item.note) ||
      !Array.isArray(item.phases) || !item.phases.length || item.phases.length > 10) return null;
  const checked: Phase[] = [];
  for (const phase of item.phases) {
    if (!phase || typeof phase !== "object" || !words(phase.title) || !list(phase.steps) || !list(phase.materials) || !list(phase.verify)) return null;
    checked.push({title:phase.title,steps:phase.steps,materials:phase.materials,verify:phase.verify});
  }
  return { title:item.title, phases:checked, note:item.note };
}

export default function InspirationPlan({ canCheckPlan }: { canCheckPlan: boolean }) {
  const [status,setStatus] = useState<Status>("unavailable");
  const [room,setRoom] = useState<Room>("bathroom");
  const [scope,setScope] = useState<Scope>("refresh");
  const [plan,setPlan] = useState<Plan | null>(null);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const currentRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!canCheckPlan) return;
    const controller = new AbortController();
    fetch(endpoint,{cache:"no-store",credentials:"same-origin",signal:controller.signal})
      .then(async response => {
        if (!response.ok) return;
        const body = await response.json();
        if (!controller.signal.aborted && (body?.status === "ready" || body?.status === "guest" || body?.status === "locked")) setStatus(body.status);
      })
      .catch(() => { /* An undeployed or unavailable service leaves the public example intact. */ });
    return () => { controller.abort(); currentRequest.current?.abort(); };
  }, [canCheckPlan]);

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCheckPlan || busy || status !== "ready") return;
    const controller = new AbortController();
    currentRequest.current = controller;
    setBusy(true);
    setPlan(null);
    setMessage("");
    try {
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room,scope}),cache:"no-store",credentials:"same-origin",signal:controller.signal});
      if (controller.signal.aborted) return;
      if (response.status === 401 || response.status === 403) {
        setStatus(response.status === 401 ? "guest" : "locked");
        setMessage("Pristup osobnom planu trenutačno nije dostupan. Primjer možeš i dalje pregledati.");
        return;
      }
      const result = response.ok ? parsePlan(await response.json(),room,scope) : null;
      if (!result) { setMessage("Plan trenutačno nije dostupan. Pokušaj ponovno ili pogledaj primjer."); return; }
      if (!controller.signal.aborted) {
        setPlan(result);
        setMessage("Plan za odabranu prostoriju i opseg je pripremljen ispod.");
      }
    } catch {
      if (!controller.signal.aborted) setMessage("Plan se nije mogao učitati. Pokušaj ponovno.");
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }

  return <section className="studio" aria-labelledby="studio-title">
    <div className="studio-header">
      <div>
        <p className="studio-badge">{status === "ready" ? "Osobni plan · probni pristup" : "Premium za klijente · u pripremi"}</p>
        <h2 id="studio-title">Od spremljene ideje do popisa za tvoj prostor</h2>
        <p>Galerija, filtri i favoriti ostaju besplatni. Osobni plan spaja odabranu prostoriju i opseg s redoslijedom koraka, materijalima i pitanjima za provjeru.</p>
      </div>
      <p className="studio-disclaimer">{status === "ready" ? "Plan možeš isprobati za podržane prostorije. Unos ovdje nije spremljen projekt." : "Kupnja nije dostupna. U nastavku je slobodan primjer; ne trebaš račun niti stvarne mjere."}</p>
    </div>

    <details className="studio-sample" open>
      <summary>Primjer plana: osvježenje male kupaonice</summary>
      <p>Polazište: kupaonica od 4 m², bez premještanja instalacija. Ovo nije plan za tvoju kupaonicu, nego primjer kako donijeti odluke.</p>
      <div className="studio-grid">
        <article><h3>1. Kolekcija</h3><div className="studio-swatches" aria-hidden="true"><span></span><span></span><span></span></div><p>Topla bež, svijetli hrast i mat crna. Zadrži svijetle velike plohe, a tamnu boju isprobaj prvo na ručkama i rasvjeti.</p></article>
        <article><h3>2. Popis materijala</h3><ul><li>Uzorak podne pločice s protukliznim svojstvima i uzorak fuge.</li><li>Ogledalo i ormarić prikladni za vlažan prostor.</li><li>Ako se oblaže mokra zona, s izvođačem provjeri cijeli sustav hidroizolacije.</li></ul></article>
        <article><h3>3. Prilagodi svom prostoru</h3><ol><li>Izmjeri raspoloživu širinu uz vrata, tuš i postojeće priključke.</li><li>Označi dubinu ormarića na podu i provjeri slobodan prolaz i otvaranje vrata.</li><li>Usporedi uzorke pod stvarnom rasvjetom prije narudžbe.</li></ol></article>
      </div>
    </details>

    {status === "ready" && <form className="studio-form" onSubmit={createPlan} aria-label="Pripremi osobni plan">
      <label>Prostorija<select value={room} disabled={busy} onChange={(event) => { setRoom(event.target.value as Room); setPlan(null); setMessage(""); }}>{Object.entries(rooms).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label>Opseg<select value={scope} disabled={busy} onChange={(event) => { setScope(event.target.value as Scope); setPlan(null); setMessage(""); }}>{Object.entries(scopes).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <button className="btn lime" type="submit" disabled={busy}>{busy ? "Pripremam…" : "Složi plan"}</button>
    </form>}
    <p className="studio-status" role="status">{message}</p>
    {status === "ready" && plan && <div className="studio-plan">
      <h3>{plan.title}</h3>
      <div className="studio-grid">{plan.phases.map((phase,index) => <article key={index}><h4>{phase.title}</h4>
        <strong>Koraci</strong><ul>{phase.steps.map((item,i) => <li key={i}>{item}</li>)}</ul>
        <strong>Materijali</strong><ul>{phase.materials.map((item,i) => <li key={i}>{item}</li>)}</ul>
        <strong>Provjeri</strong><ul>{phase.verify.map((item,i) => <li key={i}>{item}</li>)}</ul>
      </article>)}</div>
      <p>{plan.note}</p>
    </div>}
    <style jsx>{`
      .studio{background:#edf4e9;color:#233f31;border-radius:22px;padding:clamp(16px,4vw,36px);margin-bottom:28px;scroll-margin-top:12px}
      .studio-header{display:grid;grid-template-columns:1.6fr 1fr;gap:18px;align-items:end;margin-bottom:16px}.studio-header h2{color:#193d2d;max-width:23ch;margin:8px 0;font-size:clamp(25px,4vw,40px);line-height:1.12;letter-spacing:-.03em}.studio-header p{margin:0;line-height:1.55}.studio-badge{font-weight:750;color:#285d43;font-size:.86rem}.studio-disclaimer{padding:10px 12px;border-left:3px solid #769969;font-size:.94rem}
      .studio-sample{background:#f9fbf7;border:1px solid #c8d8c2;border-radius:14px;padding:12px}.studio-sample summary{cursor:pointer;min-height:44px;font-weight:750;padding:10px 4px}.studio-sample p{line-height:1.52}.studio-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.studio-grid article{min-width:0;background:#fff;border:1px solid #d5e0d1;border-radius:10px;padding:12px;overflow-wrap:anywhere}.studio-grid h3,.studio-grid h4{margin:0 0 8px;color:#234332}.studio-grid p,.studio-grid ul,.studio-grid ol{margin:6px 0;font-size:.93rem;line-height:1.55}.studio-grid ul,.studio-grid ol{padding-left:18px}.studio-grid li+li{margin-top:5px}
      .studio-swatches{display:flex;gap:6px;margin:9px 0}.studio-swatches span{width:26px;height:26px;border-radius:8px;background:#d6bea0}.studio-swatches span:nth-child(2){background:#b08a5f}.studio-swatches span:nth-child(3){background:#282b28}
      .studio-form{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:10px;margin-top:18px}.studio-form label{display:grid;gap:6px;font-weight:700;min-width:0}.studio-form select,.studio-form button{width:100%;min-height:44px;font-size:16px}.studio-status:empty{display:none}.studio-plan{margin-top:16px}.studio summary:focus-visible,.studio select:focus-visible,.studio button:focus-visible{outline:2px solid #206348;outline-offset:3px}
      @media(max-width:720px){.studio-header,.studio-grid,.studio-form{grid-template-columns:1fr}}
    `}</style>
  </section>;
}
