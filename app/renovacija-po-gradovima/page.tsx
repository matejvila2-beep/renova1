import Link from "next/link";
import {marketingMetadata} from "@/lib/marketing-metadata";
import {webPageJsonLd,regionGuideBreadcrumbJsonLd} from "@/lib/seo-jsonld";
import SeoJsonLd from "../seo-jsonld";
import styles from "./regional.module.css";

export const metadata=marketingMetadata("/renovacija-po-gradovima");
const cities=["Osijek","Zagreb","Split","Rijeka"] as const;

export default function RegionalRenovationGuide(){
 return <main className={"page "+styles.page}><SeoJsonLd value={webPageJsonLd("/renovacija-po-gradovima")}/><SeoJsonLd value={regionGuideBreadcrumbJsonLd()}/><div className="wrap">
  <nav className="nav" aria-label="Glavna navigacija"><Link href="/" className="logo">RENOVA<span>.</span></Link><Link href="/kalkulator">Kalkulator ↗</Link></nav>
  <nav aria-label="Putanja stranice" className={styles.breadcrumb}><Link href="/">Početna</Link><span aria-hidden="true"> / </span><span aria-current="page">Renovacija po gradovima</span></nav>
  <header className={styles.hero}><div className="eyebrow">RENOVA · Planiranje u Hrvatskoj</div><h1 id="glavni-sadrzaj" tabIndex={-1}>Renovacija po gradovima</h1><p>Osijek, Zagreb, Split ili Rijeka? Prvo odaberi gdje se izvode radovi. RENOVA povezuje dostupne cjenovne izvore, okvirni troškovnik i pripremu upita izvođaču — bez pretpostavke da su cijene svugdje iste.</p></header>
  <section className={styles.section} aria-labelledby="regional-cities"><h2 id="regional-cities">Odaberi grad za procjenu</h2><p>Kalkulator se otvara s odabranim gradom. Prikazuje dostupne lokalne i posebno označene šire izvore; pokrivenost nije jednaka za svaki grad ili stavku.</p>
   <div className={styles.cityGrid}>{cities.map(city=><Link className={styles.city} href={{pathname:"/kalkulator",query:{city}}} key={city}><strong>{city}</strong><span>Otvori kalkulator <b aria-hidden="true">↗</b></span></Link>)}</div>
   <p className={styles.note}>Ako nema lokalnog izvora, nemoj tretirati cijenu iz drugog grada kao lokalnu. Provjeri regiju, datum i opseg svake stavke prije planiranja budžeta.</p>
   <p><Link className={styles.textLink} href="/kalkulator">Ostali gradovi i područja Hrvatske ↗</Link></p>
  </section>
  <section className={styles.section} aria-labelledby="regional-steps"><h2 id="regional-steps">Kako procijeniti budžet prije razgovora s izvođačem?</h2>
   <ol className={styles.steps}>
    <li><strong>Odredi opseg i mjere.</strong> Zapiši koje prostorije i radove obnavljaš, potrebne količine i jedinice. Ako nisi siguran u mjere, zatraži izmjeru prije konačnog dogovora.</li>
    <li><strong>Provjeri izvore za područje.</strong> U kalkulatoru pronađi odgovarajuću stavku. Pregledaj datum i podrijetlo cijene te je li iznos raspon, početna cijena ili cijena po jedinici.</li>
    <li><strong>Odvoji rad i materijal.</strong> Provjeri jesu li uključeni materijal, PDV, demontaža, odvoz i priprema. Dva cjenika za različit opseg nisu izravno usporediva.</li>
    <li><strong>Usporedi konkretne pisane ponude.</strong> Traži jednak opis radova i jedinice, tko nabavlja materijal, rok, uključene i izostavljene stavke. Provjeri odgovornost i uvjete izravno s izvođačem.</li>
   </ol>
   <p className={styles.note}>RENOVA procjena je informativna, nije obvezujuća ponuda niti potvrda dostupnosti ili kvalitete izvođača.</p>
  </section>
  <section className={styles.section} aria-labelledby="regional-tools"><h2 id="regional-tools">Nastavi s alatom koji ti treba</h2><div className={styles.tools}>
   <Link href="/inspiracija">Ideje za prostor <span>↗</span></Link><Link href="/vanjski-radovi">Fasada, krov i dvorište <span>↗</span></Link><Link href="/radim-sam">Plan samostalne renovacije <span>↗</span></Link><Link href="/izvodaci">Pretraži izvođače po području <span>↗</span></Link>
  </div><p>U imeniku provjeri stvarno dostupne profile i područja rada. Ako nema odgovarajućeg profila, to ne znači da je ponuda zajamčena.</p></section>
  <footer className={styles.footer}><Link href="/" className="logo">RENOVA<span>.</span></Link><Link href="/o-nama">O RENOVA-i</Link></footer>
 </div></main>;
}
