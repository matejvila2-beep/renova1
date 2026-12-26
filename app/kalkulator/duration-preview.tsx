"use client";
import PremiumDuration from "./premium-duration";
import {useState} from "react";
import {estimateCalculatorTiming,timingPresets,type TimingPreset} from "@/lib/calculator-planning";
import styles from "./planning.module.css";
import ExtraDuration from "./extra-duration";

export default function DurationPreview(){
 const [preset,setPreset]=useState<TimingPreset>("bath-standard");
 const [area,setArea]=useState("5");
 const [unknowns,setUnknowns]=useState(false);
 const detail=timingPresets[preset];
 const estimate=estimateCalculatorTiming(preset,area,unknowns);
 return <section className={styles.block+" calc-no-print"} aria-labelledby="calc-duration-title">
   <div className={styles.header}><div><div className="eyebrow">Planiranje radova</div><h2 id="calc-duration-title">Koliko će trajati?</h2><p className="calc-muted">Procjena je za odabrani scenarij kupaonice, ne za cijeli popis cijena iznad.</p></div><span className="calc-tag">Besplatna procjena</span></div>
   <div className={styles.layout}>
    <div className={styles.controls}>
     <div className="field"><label htmlFor="calc-duration-scope">Scenarij radova</label><select value={preset} id="calc-duration-scope" onChange={event=>setPreset(event.target.value as TimingPreset)}>{Object.entries(timingPresets).map(([id,value])=><option key={id} value={id}>{value.label}</option>)}</select></div>
     <div className="field"><label htmlFor="calc-duration-area">Površina tlocrta kupaonice (m²)</label><input id="calc-duration-area" inputMode="decimal" maxLength={10} value={area} onChange={event=>setArea(event.target.value)} aria-describedby="calc-duration-scope-note"/></div>
     <label className={styles.checkbox}><input type="checkbox" checked={unknowns} onChange={event=>setUnknowns(event.target.checked)}/> Ima vlage, novog klasičnog estriha ili drugih nepoznanica u podlozi</label>
     <p className="calc-muted" id="calc-duration-scope-note">{detail.scope}</p>
    </div>
    <div className={styles.result} aria-live="polite">
     <strong>Okvir od početka radova</strong>
     {estimate.kind==="range"?<><div className="calc-price">{estimate.calendarDays.join("–")} dana</div><p>Kalendarski dani, uz dogovorene ekipe, petodnevni radni tjedan i spreman materijal. Rok ne uključuje čekanje termina ili isporuke. Spremnost za korištenje potvrdi s izvođačem prema ugrađenom sustavu.</p></>:estimate.kind==="empty"?<p>Unesi valjanu površinu, npr. 5 ili 4,5 m².</p>:<p>Za ovaj opseg nema dovoljno pouzdanog raspona. Izvođač prvo treba provjeriti dimenzije i podlogu.</p>}
     <details><summary>Kako je raspon procijenjen?</summary><p>Orijentir iz objavljenih primjera izvođača i tehničkih uputa, ne izmjereni hrvatski prosjek. Materijali i stvarni uvjeti mogu produljiti rok.</p><ul><li><a href="https://keramicarosijek.com/blog-koliko-traje-renovacija-kupaonice.html" target="_blank" rel="noreferrer">Keramičar Osijek · faze i rokovi</a></li><li><a href="https://skobic-keramika.hr/blog/adaptacija-kupaonice" target="_blank" rel="noreferrer">Škobić · standardna adaptacija</a></li><li><a href="https://avantgard-homes.com/adaptacija-kupaonice/" target="_blank" rel="noreferrer">Avantgard · zahtjevniji radovi</a></li><li><a href="https://cdnmedia.mapei.com/docs/librariesprovider37/products-documents/1_00074_keraflex-maxi-s1_hr-hr_727624276a91410f8167db8f66955c67.pdf?sfvrsn=957ce15e_0#page=4" target="_blank" rel="noreferrer">Mapei · primjer čekanja prije fugiranja</a></li></ul></details>
    </div>
   </div>
   <ExtraDuration/>
   <div className={styles.premium} aria-labelledby="calc-premium-title">
    <div><span className={styles.badge}>Premium · u pripremi</span><h3 id="calc-premium-title">Cijeli plan, fazu po fazu</h3><p>Za usporedbu ponuda nije dovoljan samo ukupan iznos. Detaljni plan pokazuje gdje treba provjeriti što je uključeno, gdje nastaje čekanje i koje stavke još nemaju potvrđenu cijenu.</p>{process.env.NEXT_PUBLIC_RENOVA_CALCULATOR_TEST_UI !== "true" && <p className={styles.availability}>Kupnja još nije dostupna. Osnovni kalkulator i ispis ostaju besplatni.</p>}</div>
    <div className={styles.sample}><span className="calc-tag">Besplatan uvid · prva faza</span><strong>{detail.phase}</strong><p>{detail.phasePreview}</p><details><summary>Pogledaj što donosi Premium</summary><ul><li>Redoslijed od pripreme do primopredaje</li><li>Rad odvojeno od tehnološkog čekanja</li><li>Troškovnik po fazama uz izvore i otvorene stavke</li><li>Popis pitanja za provjeru ponude</li></ul></details></div>
    {process.env.NEXT_PUBLIC_RENOVA_CALCULATOR_TEST_UI === "true" && <div className={styles.premiumState}><PremiumDuration preset={preset} area={area} unknowns={unknowns}/></div>}
   </div>
 </section>;
}
