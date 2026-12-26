import Link from "next/link";
import { inspirationRoomHref, inspirationRooms } from "@/lib/inspiration-room";
import styles from "./steps.module.css";

const rooms = ["kupaonica", "kuhinja", "dnevni-boravak"] as const;

export const metadata = { title: "Radim sam", alternates: { canonical: "https://renova-dom.eu/radim-sam" }, description: "Isplaniraj renovaciju koju radiš sam: ideje, okvirni troškovi i privatni planer, bez slanja upita." };

export default function RadimSam() {
  return <main className="page"><div className="wrap">
    <nav className="nav"><Link href="/" className="logo">RENOVA<span>.</span></Link><Link href="/">← Početna</Link></nav>
    <header className="pagehead">
      <p className="eyebrow">RENOVA · SAM SVOJ MAJSTOR</p>
      <h1 id="glavni-sadrzaj" tabIndex={-1}>Radim sam</h1>
      <p>Ideje, okvirni trošak i privatni popis radova. Ništa se ne objavljuje i ne šalje se upit izvođačima.</p>
    </header>
    <section aria-labelledby="diy-steps">
      <h2 id="diy-steps">Tri koraka za tvoj prostor</h2>
      <ol className={styles.list}>
        <li className={styles.step}><div className={styles.head}><h3>1. Odaberi ideje</h3><Link className="btn light" href="/inspiracija">Pregledaj inspiraciju ↗</Link></div><details><summary>Ideje po prostoriji</summary><nav aria-label="Ideje po prostoriji" className={styles.rooms}>{rooms.map(room => <Link key={room} href={inspirationRoomHref(room)}>{inspirationRooms[room]} ↗</Link>)}</nav></details></li>
        <li className={styles.step}><div className={styles.head}><h3>2. Procijeni trošak</h3><Link className="btn light" href="/kalkulator">Otvori kalkulator ↗</Link></div><details><summary>Što cijena uključuje?</summary><p>Odaberi grad i stavke koje želiš provjeriti. Objavljene cijene mogu uključivati rad, materijal ili oboje. Provjeri što je uključeno u pojedinu stavku prije kupnje.</p></details></li>
        <li className={styles.step}><div className={styles.head}><h3>3. Složi popis radova</h3><Link className="btn lime" href="/privatni-planer">Otvori privatni planer ↗</Link></div><details><summary>Kako spremiti popis?</summary><p>U privatni planer dodaj mjere, materijale, zadatke i rokove ili prenesi odabrane radove iz kalkulatora. Za spremanje se prijavi. Ne otvaraš javni projekt.</p></details></li>
      </ol>
    </section>
  </div></main>;
}
