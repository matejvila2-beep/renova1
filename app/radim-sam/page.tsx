import Link from "next/link";
import { inspirationRoomHref, inspirationRooms } from "@/lib/inspiration-room";

const rooms = ["kupaonica", "kuhinja", "dnevni-boravak"] as const;

export const metadata = { title: "Radim sam", alternates: { canonical: "https://renova-dom.eu/radim-sam" }, description: "Isplaniraj renovaciju koju radiš sam: ideje, okvirni troškovi i privatni planer, bez slanja upita." };

export default function RadimSam() {
  return <main className="page"><div className="wrap">
    <nav className="nav"><Link href="/" className="logo">RENOVA<span>.</span></Link><Link href="/">← Početna</Link></nav>
    <header className="pagehead">
      <p className="eyebrow">RENOVA · SAM SVOJ MAJSTOR</p>
      <h1 id="glavni-sadrzaj" tabIndex={-1}>Radim sam</h1>
      <p>Ne trebaš izvođača? Pronađi ideje, procijeni trošak i složi svoj popis obaveza. Ovdje se ništa ne objavljuje i ne šalje se upit izvođačima.</p>
    </header>
    <section aria-labelledby="diy-steps">
      <h2 id="diy-steps">Tri koraka za tvoj prostor</h2>
      <ol style={{display:"grid",gap:12,paddingInlineStart:24}}>
        <li className="panel" style={{padding:18}}><h3>Odaberi što želiš promijeniti</h3><p>Za početak izaberi jednu prostoriju i zabilježi što želiš zadržati. U galeriji filtriraj ideje prema prostoriji.</p><Link className="btn light" href="/inspiracija" style={{minHeight:44}}>Pregledaj inspiraciju ↗</Link><nav aria-label="Ideje po prostoriji" style={{display:"flex",flexWrap:"wrap",gap:"0 16px",marginTop:8}}>{rooms.map(room => <Link key={room} href={inspirationRoomHref(room)} style={{display:"inline-flex",alignItems:"center",minHeight:44,textDecoration:"underline"}}>{inspirationRooms[room]} ↗</Link>)}</nav></li>
        <li className="panel" style={{padding:18}}><h3>Složi okvirni troškovnik</h3><p>Odaberi grad i stavke koje želiš provjeriti. Objavljene cijene mogu uključivati rad, materijal ili oboje. Za kupnju materijala provjeri što je uključeno u pojedinu stavku.</p><Link className="btn light" href="/kalkulator" style={{minHeight:44}}>Otvori kalkulator ↗</Link></li>
        <li className="panel" style={{padding:18}}><h3>Zapiši što treba napraviti</h3><p>U privatni planer dodaj mjere, popis materijala, bilješke, zadatke i rokove. Za spremanje se prijavi. Ne moraš otvarati javni projekt.</p><Link className="btn lime" href="/privatni-planer" style={{minHeight:44}}>Otvori privatni planer ↗</Link></li>
      </ol>
    </section>
  </div></main>;
}
