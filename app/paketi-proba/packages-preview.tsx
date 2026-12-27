"use client";

import { useState } from "react";
import Link from "next/link";

type Profile = "client" | "contractor";
type State = { profile: Profile; paid: boolean; sent: number; active: number; draft: boolean; planOpen: boolean; notice: string };
type Action = "send" | "project" | "plan" | "upgrade";
const starts = (profile: Profile): State => ({profile, paid:false, sent:2, active:1, draft:true, planOpen:false, notice:""});
const limit = (paid: boolean) => paid ? 30 : 3;

function step(s: State, action: Action): State {
 if (action === "upgrade") return {...s, paid:!s.paid, planOpen:false, notice:s.paid ? "Vraćen je besplatni paket. Postojeći projekti i podaci ostaju dostupni." : "Probni paket je uključen, bez plaćanja. Tvoji nacrti i projekti ostaju."};
 if (action === "send" && s.profile === "contractor") {
  if (s.sent >= limit(s.paid)) return {...s, draft:true, notice:"Dosegnut je mjesečni limit. Ponuda nije poslana. Nacrt ostaje spremljen."};
  return {...s, sent:s.sent+1, draft:false, notice:"Ponuda je poslana samo u ovoj probi."};
 }
 if (action === "project" && s.profile === "client"){
  if (!s.paid && s.active >= 1) return {...s, notice:"Na besplatnom računu možeš imati jedan aktivni upit. Završi postojeći ili isprobaj Premium. Privatni planovi ne ulaze u limit."};
  return {...s, active:s.active+1, notice:"Dodan je primjer aktivnog upita."};
 }
 if (action === "plan" && s.profile === "client"){
  if (!s.paid) return {...s, notice:"Detaljan plan je dio Premiuma. Osnovni kalkulator i tvoj projekt ostaju dostupni."};
  return {...s, planOpen:true, notice:"Otvoren je ogledni Premium plan. Iznosi su ilustrativni."};
 }
 return s;
}

const plans = {
 client:{
  free:["Besplatan kalkulator, okvirni budžet i trajanje","Jedan aktivni upit izvođačima","Privatni planovi, poruke i pregled ponuda"],
  paid:["Dvije ponude uz izvornu stranicu i provjeru nejasnih stavki","Prilagođene faze i raspodjela budžeta za kupaonicu","Više istodobnih javnih upita u testnoj verziji"],
  name:"Premium", tagline:"Od okvirne procjene do plana po kojem možeš krenuti u radove."
 },
 contractor:{
  free:["Profil i pregled upita","3 poslane ponude mjesečno","Poruke, nacrti i već dogovoreni poslovi"],
  paid:["30 poslanih ponuda mjesečno (probni limit)","Ponovi posao pomoću kopije predloška","Preuzmi ogledni PDF bez promjene izvornog predloška"],
  name:"Pro", tagline:"Pošalji više ponuda i manje prepisuj."
 }
};

export default function PackagesPreview({initialProfile}: {initialProfile: Profile}) {
 const [s, set] = useState<State>(()=>starts(initialProfile));
 const p=plans[s.profile], contractor=s.profile==="contractor";
 const act=(action:Action)=>set(v=>step(v,action));
 return <main className="pkg">
 <header><span>RENOVA / RADNA PROBA</span><h1>Jedan besplatan račun. Dva razloga za nadogradnju.</h1><p>Za osnovni posao ne treba kartica. Nadogradnju biraš kad ti treba više.</p></header>
 <p className="warning">Interaktivni primjer. Koristi izmišljene podatke i ne otvara naplatu niti mijenja tvoj račun.</p>
 <div role="group" aria-label="Vrsta računa" className="switch">
  <button type="button" aria-pressed={contractor} onClick={()=>set(starts("contractor"))}>Izvodim radove</button>
  <button type="button" aria-pressed={!contractor} onClick={()=>set(starts("client"))}>Renoviram dom</button>
 </div>
 <section className="cards" aria-label="Usporedba paketa">
  <article><small>ZA POČETAK</small><h2>Free <em>0 €</em></h2><ul>{p.free.map(f=><li key={f}>{f}</li>)}</ul></article>
  <article className="paid"><small>PLAĆENI PAKET U PRIPREMI</small><h2>{p.name}</h2><p>{p.tagline}</p><ul>{p.paid.map(f=><li key={f}>{f}</li>)}</ul></article>
 </section>
 <section className="demo" aria-label="Isprobaj ograničenja">
  <small>ISPROBAJ U PRAKSI</small><h2>{contractor?"Slanje ponuda":"Moj projekt"}</h2>
  <p>Paket u probi: <strong>{s.paid?p.name:"Free"}</strong></p>
  {contractor ? <><p><strong>{s.sent} / {limit(s.paid)}</strong> poslanih ponuda ovaj mjesec.</p>{s.draft && <p>Nacrt ponude: obnova kupaonice.</p>}<button type="button" onClick={()=>act("send")}>Pošalji probnu ponudu</button></> :
   <><p>Aktivni upiti: <strong>{s.active}</strong>. Privatni planovi, zadaci, poruke i stare ponude ostaju dostupni.</p><div className="actions"><button type="button" onClick={()=>act("project")}>Dodaj probni upit</button><button type="button" onClick={()=>act("plan")}>Otvori detaljan plan</button></div></>}
  <button type="button" className="secondary" onClick={()=>act("upgrade")}>{s.paid?"Vrati besplatni paket":"Isprobaj "+p.name+" bez naplate"}</button>
  <p role="status">{s.notice}</p><p><Link href={contractor?"/ponude-radionica":"/premium-projekt-proba"}>{contractor?"Isprobaj Pro radionicu":"Otvori ogledni Premium projekt"}</Link></p>
  {s.planOpen && <div className="example"><strong>Budžet po fazama: primjer kupaonice</strong><ul><li>Priprema i demontaža: 450 €</li><li>Instalacije: 900 €</li><li>Pločice i završni radovi: 1.050 €</li><li>Rezerva: 240 €. Odvoz provjeriti u ponudi.</li></ul></div>}
 </section>
 <footer><p><Link href={contractor?"/pretplata":"/pretplata?audience=client"}>Natrag na usporedbu paketa</Link></p>Ograničenja ne brišu postojeće podatke. Kupnja, cijena i uključivanje stvarnih ograničenja nisu dio ove probe.</footer>
 <style jsx>{`
 .pkg{max-width:970px;margin:0 auto;padding:24px 16px 48px;background:#f6faf8;color:#18342c}
 header{padding:clamp(20px,5vw,46px);background:#143e34;color:white;border-radius:20px}
 header h1{font-size:clamp(2rem,5vw,3.8rem);line-height:1.04;margin:.28em 0;color:inherit}
 header p{margin-bottom:0} header span,small{font-size:.77rem;letter-spacing:.08em;font-weight:800}
 .warning{background:#e8f1f0;padding:12px;border-radius:9px}
 .switch,.actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:12px}
 article,.demo{border:1px solid #d5e1dc;background:white;border-radius:16px;padding:clamp(16px,4vw,25px)}
 article h2,.demo h2{color:inherit;margin:.28em 0}article li+li{margin-top:7px}article ul,.example ul{padding-left:1.25em}
 article.paid{background:#def0da;color:#173b24}em{font-style:normal;font-size:.8em;margin-left:.4em}
 .demo{margin-top:16px}button{min-height:44px;background:white;color:#174234;border:1px solid #59796d;border-radius:8px;padding:8px 13px;font-weight:750;white-space:normal;cursor:pointer}
 button[aria-pressed=true],.demo button.secondary{background:#174234;color:white}.demo button.secondary{display:block;margin-top:12px}
 button:focus-visible{outline:2px solid #008077;outline-offset:3px}.demo p[role=status]{min-height:1.4em;font-weight:650}
 .example{background:#eef6eb;border-radius:8px;padding:12px}footer{margin-top:17px;font-size:.9rem}
 `}</style>
 </main>;
}
