"use client";

import Link from "next/link";
import {inspirationRoomFilters,type InspirationRoom} from "@/lib/inspiration-room";
import InspirationPlan from "./inspiration-plan";
import { useEffect, useMemo, useState } from "react";

type Idea = { id: string; title: string; room: string; style: string; note: string; image: string; };
const ideas: Idea[] = [
  { id: "warm-minimal", title: "Toplina prirodnih materijala", room: "Dnevni boravak", style: "Japandi", note: "Svijetlo drvo, mekane teksture i mirna paleta.", image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85" },
  { id: "soft-kitchen", title: "Kuhinja koja okuplja", room: "Kuhinja", style: "Moderni", note: "Čiste linije, topli tonovi i pametno spremanje.", image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85" },
  { id: "spa-bath", title: "Mali kućni wellness", room: "Kupaonica", style: "Minimalistički", note: "Kamen, prirodno svjetlo i detalji bez viška.", image: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=85" },
  { id: "earth-bedroom", title: "Mirna zona za odmor", room: "Spavaća soba", style: "Mediteranski", note: "Zemljani tonovi i prozračni prirodni materijali.", image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1200&q=85" },
  { id: "living-green", title: "Zelenilo kao dio interijera", room: "Dnevni boravak", style: "Skandinavski", note: "Biljke, jednostavan namještaj i dnevno svjetlo.", image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85" },
  { id: "stone-kitchen", title: "Tekstura koja daje karakter", room: "Kuhinja", style: "Industrijski", note: "Kontrast kamena, metala i toplog drveta.", image: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85" },
  { id: "bright-bath", title: "Svježina u svakom detalju", room: "Kupaonica", style: "Mediteranski", note: "Svijetle plohe i prirodni akcenti.", image: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=85" },
  { id: "quiet-bedroom", title: "Jednostavno, mekano, tvoje", room: "Spavaća soba", style: "Japandi", note: "Uravnotežen prostor za sporiji ritam.", image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85" },
];
const rooms = inspirationRoomFilters;
const styles = ["Svi stilovi", "Japandi", "Moderni", "Minimalistički", "Mediteranski", "Skandinavski", "Industrijski"];

const inspirationTips = {
  "warm-minimal": "Biraj jedan ton drva i isprobaj uzorak tkanine pokraj prozora.",
  "soft-kitchen": "Označi na podu dubinu elemenata i provjeri prolaz dok su ladice otvorene.",
  "spa-bath": "Spoji mat pločice s jednom toplom teksturom i provjeri uzorke kad su mokri.",
  "earth-bedroom": "Prije bojanja isprobaj dvije nijanse na zidu u jutarnjem i večernjem svjetlu.",
  "living-green": "Rasporedi biljke prema stvarnom svjetlu; ostavi prolaz slobodnim.",
  "stone-kitchen": "Uz teksturu provjeri održavanje radne plohe i položaj rasvjete.",
  "bright-bath": "Isprobaj svijetli uzorak uz postojeću sanitariju; fuge uskladi tek nakon toga.",
  "quiet-bedroom": "Označi dimenzije kreveta na podu pa provjeri možeš li otvoriti ormar."
} as Record<string,string>;
const knownIdeas = new Set(ideas.map(idea => idea.id));
const savedKey = "renova-inspiration-saved";

export default function InspirationGallery({ clientTools, canCheckPlan, initialRoom }: { clientTools: boolean; canCheckPlan: boolean; initialRoom: InspirationRoom }) {
  const [room, setRoom] = useState<InspirationRoom>(initialRoom);
  const [style, setStyle] = useState("Svi stilovi");
  const [saved, setSaved] = useState<string[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    if (!clientTools) return;
    try {
      const raw: unknown = JSON.parse(window.localStorage.getItem(savedKey) || "[]");
      if (Array.isArray(raw)) setSaved([...new Set(raw.filter((id): id is string => typeof id === "string" && knownIdeas.has(id)))]);
    } catch { /* Missing or blocked storage leaves a usable gallery. */ }
  }, [clientTools]);
  const visible = useMemo(() => ideas.filter((idea) => (room === "Sve" || idea.room === room) && (style === "Svi stilovi" || idea.style === style) && (!showSaved || saved.includes(idea.id))), [room, style, showSaved, saved]);
  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved,id];
    setSaved(next);
    try { window.localStorage.setItem(savedKey, JSON.stringify(next)); setSavedNotice(""); }
    catch { setSavedNotice("Preglednik ne dopušta spremanje. Odabir vrijedi samo dok je ova stranica otvorena."); }
  }

  return (
    <main className="page inspiration-page">
      <div className="wrap">
        <nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><div className="navlinks"><Link href="/kalkulator">Kalkulator</Link><Link href="/izvodaci">Izvođači</Link><Link className="btn" href="/dashboard">{clientTools ? "Moje renovacije ↗" : "Nadzorna ploča ↗"}</Link></div></nav>
        <header className="inspiration-hero">
          <div className="eyebrow">RENOVA / INSPIRACIJA</div>
          <h1 id="glavni-sadrzaj" tabIndex={-1}>Ideje za prostor<br /><span>u kojem živiš.</span></h1>
          <p>Istraži ideje po prostoriji i stilu. Spremi što ti se sviđa pa isprobaj savjete s pravim mjerama i svjetlom u svom domu.</p>
          <div className="inspiration-hero-actions"><a className="btn lime" href="#ideje">Pregledaj ideje ↓</a><span>{clientTools ? "Besplatno · bez računa" : "Javna galerija"}</span></div>
        </header>

        <section className="inspiration-controls" aria-label="Filtriraj inspiraciju">
          <div className="filter-group"><span>PROSTORI</span><div className="filter-options">{rooms.map((item) => <button key={item} type="button" aria-pressed={room === item} className={room === item ? "filter-chip selected" : "filter-chip"} onClick={() => setRoom(item)}>{item}</button>)}</div></div>
          <div className="filter-group"><label htmlFor="style-filter">STIL</label><select id="style-filter" value={style} onChange={(event) => setStyle(event.target.value)}>{styles.map((item) => <option key={item}>{item}</option>)}</select></div>
          {clientTools && <button type="button" aria-pressed={showSaved} className={showSaved ? "saved-toggle selected" : "saved-toggle"} onClick={() => setShowSaved((value) => !value)}>♡ Spremljene ideje ({saved.length})</button>}
        </section>

        <section className="inspiration-results" id="ideje" aria-label="Ideje za dom">
          {clientTools && <><p className="saved-note">Favoriti se spremaju u ovom pregledniku, ne na računu.</p><p className="saved-note" role="status">{savedNotice}</p></>}
          <div className="results-heading"><div><span className="eyebrow">IDEJE ZA DOM</span><h2>{showSaved ? "Tvoje spremljene ideje" : "Ideje koje pokreću promjenu"}</h2></div><span role="status">{visible.length} {visible.length >= 2 && visible.length <= 4 ? "ideje" : "ideja"}</span></div>
          {visible.length ? <div className="idea-grid">{visible.map((idea, index) => <article className={index === 0 && !showSaved ? "idea-card featured" : "idea-card"} key={idea.id}>
            <div className="idea-image-wrap"><img src={idea.image} alt={idea.title} loading={index > 0 ? "lazy" : "eager"} decoding="async" /><span className="idea-room">{idea.room}</span>{clientTools && <button type="button" className={saved.includes(idea.id) ? "save-idea is-saved" : "save-idea"} aria-label={"Favorit: " + idea.title} aria-pressed={saved.includes(idea.id)} onClick={() => toggleSaved(idea.id)}>{saved.includes(idea.id) ? "♥" : "♡"}</button>}</div>
            <div className="idea-info"><div className="idea-style">{idea.style}</div><h3>{idea.title}</h3><p>{idea.note}</p><p className="idea-tip"><strong>Isprobaj:</strong> {inspirationTips[idea.id]}</p>{clientTools && <Link href={{pathname:"/novi-projekt",query:{idea:idea.title,room:idea.room,style:idea.style}}}>Kreni od ove ideje ↗</Link>}</div>
          </article>)}</div> : <div className="empty-saved"><div>♡</div><h3>{showSaved ? "Još nema spremljenih ideja." : "Nema ideja za odabrane filtre."}</h3><p>{showSaved ? "Dodirni srce na ideji koja ti se sviđa i pronaći ćeš je ovdje." : "Pokušaj odabrati drugi prostor ili stil."}</p><button className="btn light" type="button" onClick={() => { setRoom("Sve"); setStyle("Svi stilovi"); setShowSaved(false); }}>Prikaži sve ideje</button></div>}
        </section>
        {clientTools && <InspirationPlan canCheckPlan={canCheckPlan} />}
        {clientTools && <section className="inspiration-next"><div><span className="eyebrow">SLJEDEĆI KORAK</span><h2>Pronašao si inspiraciju?<br />Sada je učini svojom.</h2><p>Odaberi prostor, unesi svoje želje i pripremi plan renovacije koji možeš podijeliti s izvođačima.</p></div><Link className="btn lime" href="/novi-projekt">Kreiraj projekt ↗</Link></section>}
        <footer className="inspiration-footer"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/o-nama">O nama</Link><span>Bolji prostor počinje dobrom idejom.</span></footer>
      </div>
      <style jsx>{`
        .inspiration-page button:focus-visible,.inspiration-page a:focus-visible,.inspiration-page select:focus-visible{outline:2px solid #206348;outline-offset:3px}.saved-note{color:#4b6253;font-size:.88rem;margin:0 0 8px}.saved-note:empty{display:none}.idea-info .idea-tip{min-height:0;color:#344a3c;border-left:3px solid #9db58c;padding-left:9px}.inspiration-hero{padding:75px 0 62px;border-bottom:1px solid #e1e8df}.inspiration-hero h1{font:800 clamp(48px,7vw,78px)/1.02 Manrope;letter-spacing:-4px;margin:20px 0}.inspiration-hero h1 span{color:#78945a}.inspiration-hero>p{max-width:570px;color:#68776f;font-size:17px;line-height:1.8}.inspiration-hero-actions{display:flex;align-items:center;gap:20px;flex-wrap:wrap;margin-top:27px}.inspiration-hero-actions>span{font-size:12px;color:#7a897f;font-weight:700}
        .inspiration-controls{display:flex;align-items:end;justify-content:space-between;gap:20px;padding:27px 0;border-bottom:1px solid #e1e8df}.filter-group{display:grid;gap:11px}.filter-group>span,.filter-group>label{font-size:10px;font-weight:800;letter-spacing:1.5px;color:#87958a}.filter-options{display:flex;gap:7px;flex-wrap:wrap}.filter-chip,.saved-toggle{border:1px solid #dfe7dc;background:white;color:#526258;border-radius:999px;padding:9px 13px;min-height:44px;font-size:12px;box-shadow:none}.filter-chip.selected,.saved-toggle.selected{background:#eaf1e4;color:#244b37;border-color:#cbd9c3}.filter-group select{height:40px;border:1px solid #dfe7dc;border-radius:10px;padding:0 12px;background:white;color:#31483a}.saved-toggle{white-space:nowrap;font-weight:700}
        .inspiration-results{padding:48px 0 82px}.results-heading{display:flex;align-items:end;justify-content:space-between;gap:15px;margin-bottom:25px}.results-heading h2{font:800 clamp(26px,3vw,36px)/1.15 Manrope;letter-spacing:-1.3px;margin:10px 0 0}.results-heading>span{font-size:12px;color:#819086}.idea-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.idea-card{overflow:hidden;border:1px solid #e1e8df;border-radius:19px;background:white;box-shadow:0 5px 20px #19392708;transition:transform .22s ease,box-shadow .22s ease}.idea-card:hover{transform:translateY(-5px);box-shadow:0 20px 45px #19392716}.idea-card.featured{grid-column:span 2;display:grid;grid-template-columns:1.15fr .85fr}.idea-image-wrap{height:245px;position:relative;overflow:hidden;background:#e5ebe2}.idea-card.featured .idea-image-wrap{height:100%;min-height:320px}.idea-image-wrap img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s ease}.idea-card:hover .idea-image-wrap img{transform:scale(1.035)}.idea-room{position:absolute;left:14px;bottom:14px;padding:7px 10px;background:#ffffffdf;border-radius:99px;color:#34513e;font-size:10px;font-weight:800}.save-idea{position:absolute;right:13px;top:13px;width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;background:#ffffffed;color:#244b37;font-size:22px;box-shadow:0 4px 12px #17231f20}.save-idea.is-saved{background:#d9f36b;color:#183d2e}.idea-info{padding:21px}.idea-style{font-size:10px;letter-spacing:1.4px;font-weight:800;color:#7e965b;text-transform:uppercase}.idea-info h3{font:700 19px Manrope;letter-spacing:-.4px;margin:10px 0 7px}.idea-info p{color:#718077;font-size:13px;line-height:1.65;min-height:43px}.idea-info a{display:inline-block;margin-top:12px;color:#456b3d;font-size:12px;font-weight:800}.empty-saved{text-align:center;padding:65px 20px;border:1px dashed #cbd9c3;border-radius:20px;background:#fbfcfa}.empty-saved>div{font-size:38px;color:#829b65}.empty-saved h3{font:700 22px Manrope}.empty-saved p{color:#718077;margin-bottom:22px}
        .inspiration-next{display:flex;align-items:center;justify-content:space-between;gap:25px;padding:clamp(28px,5vw,52px);margin-bottom:55px;border-radius:24px;background:linear-gradient(120deg,#183d2e,#31543a);color:white}.inspiration-next .eyebrow{color:#d9f36b}.inspiration-next h2{font:800 clamp(30px,4vw,44px)/1.1 Manrope;letter-spacing:-1.8px;margin:14px 0}.inspiration-next p{max-width:560px;color:#d7e1d8;line-height:1.7}.inspiration-footer{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:0 0 30px;color:#78857c;font-size:12px}.inspiration-footer .logo{color:#173f30}.inspiration-footer>a:nth-child(2){font-weight:700;color:#456b3d}
        @media(max-width:850px){.idea-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.idea-card.featured{grid-column:span 2}.inspiration-controls{align-items:flex-start;flex-wrap:wrap}.inspiration-next{align-items:flex-start;flex-direction:column}}
        @media(max-width:600px){.inspiration-hero{padding:45px 0}.inspiration-hero h1{font-size:clamp(34px,10vw,48px);letter-spacing:-2px}.inspiration-hero>p{font-size:15px}.inspiration-controls{display:grid;grid-template-columns:1fr}.filter-group select{width:100%}.idea-grid{grid-template-columns:1fr}.idea-card.featured{grid-column:auto;display:block}.idea-card.featured .idea-image-wrap{height:250px;min-height:0}.results-heading{align-items:flex-start;flex-direction:column}.inspiration-results{padding:35px 0 55px}.inspiration-next{padding:25px 20px}.inspiration-footer{flex-wrap:wrap}.inspiration-footer>span{width:100%;order:3}}
        @media(prefers-reduced-motion:reduce){.idea-card,.idea-image-wrap img{transition:none}.idea-card:hover,.idea-card:hover .idea-image-wrap img{transform:none}}
      `}</style>
    </main>
  );
}
