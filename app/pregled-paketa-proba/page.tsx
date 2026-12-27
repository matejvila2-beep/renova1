import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import styles from "../odluka-proba/report.module.css";

export const metadata: Metadata = {
 title: "RENOVA | Pregled probnih paketa",
 robots: { index: false, follow: false },
};

const demos = [
 { title: "1. Free, Pro i Premium", href: "/paketi-proba", cta: "Isprobaj pakete", detail: "Promijeni ulogu, potroši ogledni limit i provjeri što ostaje dostupno nakon povratka na Free." },
 { title: "2. Premium za klijente", href: "/premium-projekt-proba", cta: "Otvori ogledni projekt", detail: "Odaberi opseg kupaonice, pregledaj faze i vidi kako se raspoređuje zadani budžet." },
 { title: "3. Usporedba skeniranih ponuda", href: "/sken-usporedba-proba", cta: "Usporedi dva ogledna skena", detail: "Provjeri izvorne stavke, ukupni iznos, PDV i zajednički opseg prije prikaza razlike." },
 { title: "4. Pro za izvođače", href: "/ponude-radionica", cta: "Otvori radionicu ponuda", detail: "Kopiraj predložak, promijeni količine i preuzmi označeni ogledni PDF bez slanja klijentu." },
];

export default function RenovaTestReview() {
 if (process.env.NEXT_PUBLIC_VERCEL_ENV !== "preview") notFound();
 return <main className={styles.main}>
  <header className={styles.header}>
   <small>RENOVA · TESTNA VERZIJA</small>
   <h1>Isprobaj što dobivaš u svakom paketu</h1>
   <p>Sve probe su ogledne. Ne mijenjaju stvarni paket, ne šalju ponude i ne pokreću naplatu. Za pregled koristi izmišljene dokumente.</p>
  </header>
  {demos.map(({title,href,cta,detail}) => <section key={href} className={styles.panel}>
   <h2>{title}</h2><p>{detail}</p><Link href={href}>{cta} →</Link>
  </section>)}
  <footer><Link href="/pretplata?audience=client">Pogledaj javni prikaz paketa →</Link></footer>
 </main>;
}
