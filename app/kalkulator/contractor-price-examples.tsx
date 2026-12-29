import compact from "./compact.module.css";

// Display-only source excerpts. Keep these separate from selectable price benchmarks.
const priceLists = [
  {
    provider: "Keramičarstvo Radić",
    area: "Zagreb, Samobor i Jastrebarsko",
    href: "https://keramicarstvo-radic.hr/cjenik/",
    items: [
      { work: "Štemanje pločica", price: "12,50 €/m²", vat: "s PDV-om", scope: "Samo rad. Odvoz šute zasebna je stavka." },
      { work: "Hidroizolacija", price: "31,25 €/m²", vat: "s PDV-om", scope: "Rad i materijal." },
      { work: "Ugradnja brtvene trake", price: "6,25 €/m", vat: "s PDV-om", scope: "Rad i materijal po dužnom metru." },
      { work: "Polaganje pločica standardnih dimenzija", price: "50 €/m²", vat: "s PDV-om", scope: "Rad i ugradbeni materijal. Pločice se kupuju zasebno." },
    ],
  },
  {
    provider: "Adaptacije Rudi",
    area: "Zagreb i Sesvete",
    href: "https://www.adaptacije-rudi.org/cijena/",
    items: [
      { work: "Demit fasada · samo rad", price: "20–30 €/m²", vat: "bez PDV-a", scope: "Bez materijala. Provjeri debljinu izolacije i trošak skele." },
      { work: "Demit fasada · rad i materijal", price: "45–65 €/m²", vat: "bez PDV-a", scope: "Debljina izolacije i uključenost skele nisu navedene." },
      { work: "Uklanjanje drvenog krovišta", price: "15–25 €/m²", vat: "bez PDV-a", scope: "Uključuje odvoz stare drvene konstrukcije." },
      { work: "Skidanje krovnog pokrova", price: "10–15 €/m²", vat: "bez PDV-a", scope: "Samo uklanjanje pokrova. Odvoz nije naveden." },
    ],
  },
  {
    provider: "Steps",
    area: "Lepoglava i sjeverozapadna Hrvatska",
    href: "https://steps.hr/strojni-iskop/",
    items: [
      { work: "Strojni iskop mini bagerom", price: "75 €/h", vat: "s PDV-om", scope: "Ista satnica bez PDV-a iznosi 60 €/h. Provjeri uključuje li prijevoz stroja i odvoz materijala." },
    ],
  },
] as const;

export default function ContractorPriceExamples() {
  return (
    <details className={compact.disclosure + " " + compact.standalone + " calc-no-print"}>
      <summary>Primjeri iz cjenika izvođača</summary>
      <p className={compact.context}>
        Ovo su cijene pojedinih izvođača za navedena područja. Nisu gradski prosjeci
        i ne ulaze u tvoju procjenu ni u upit. Pri usporedbi provjeri PDV, mjernu jedinicu i opseg radova.
      </p>
      <p className={compact.checked}>Cjenici provjereni <time dateTime="2026-12-29">29. 12. 2026.</time></p>
      {priceLists.map(({provider, area, href, items}) => (
        <section className={compact.provider} key={href}>
          <header>
            <div><h2>{provider}</h2><span>{area}</span></div>
            <a className={compact.jump} href={href} target="_blank" rel="noopener noreferrer"
               aria-label={`Otvori cjenik · ${provider} (nova kartica)`}>
              Otvori cjenik <span aria-hidden="true">↗</span>
            </a>
          </header>
          <dl>
            {items.map(({work, price, vat, scope}) => (
              <div key={work}>
                <dt>{work}</dt>
                <dd><strong>{price}</strong> {vat}</dd>
                <dd>{scope}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </details>
  );
}
