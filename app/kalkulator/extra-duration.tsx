"use client";
import {useState} from "react";
import {estimateLaminateTiming,estimatePaintTiming} from "@/lib/calculator-planning";
import styles from "./planning.module.css";

export default function ExtraDuration() {
  const [scope,setScope]=useState("laminate");
  const [area,setArea]=useState("25");
  const [ready,setReady]=useState(true);
  const [acclimated,setAcclimated]=useState(false);
  const [standardSplit,setStandardSplit]=useState(true);
  const [paintArea,setPaintArea]=useState("16");
  const [wallsReady,setWallsReady]=useState(true);
  const paint=estimatePaintTiming(paintArea,!wallsReady);
  const result=estimateLaminateTiming(area,!ready,acclimated);
  return <details className={styles.extra}>
    <summary>Procijeni drugi posao: laminat, klima ili bojanje</summary>
    <div className={styles.layout}>
      <div className={styles.controls}>
        <div className="field"><label htmlFor="calc-extra-scope">Drugi radovi</label><select value={scope} id="calc-extra-scope" onChange={event=>setScope(event.target.value)}><option value="laminate">Postavljanje laminata</option><option value="paint">Bojanje jedne prostorije</option><option value="split">Standardna montaža split klime</option></select></div>
        {scope==="laminate"?<>
          <div className="field"><label htmlFor="calc-laminate-area">Površina poda jedne prostorije (m²)</label><input id="calc-laminate-area" inputMode="decimal" maxLength={10} value={area} onChange={event=>setArea(event.target.value)}/></div>
          <label className={styles.checkbox}><input type="checkbox" checked={ready} onChange={event=>setReady(event.target.checked)}/> Prostorija je prazna, podloga ravna i suha</label>
          <label className={styles.checkbox}><input type="checkbox" checked={acclimated} onChange={event=>setAcclimated(event.target.checked)}/> Laminat je već aklimatiziran prema uputama proizvoda</label>
        </>:scope==="paint"?<>
          <div className="field"><label htmlFor="calc-paint-area">Površina tlocrta prostorije (m²)</label><input id="calc-paint-area" inputMode="decimal" maxLength={10} value={paintArea} onChange={event=>setPaintArea(event.target.value)}/></div>
          <label className={styles.checkbox}><input type="checkbox" checked={wallsReady} onChange={event=>setWallsReady(event.target.checked)}/> Zidovi su suhi i bez oštećenja, dovoljna je laka priprema</label>
        </>:<label className={styles.checkbox}><input type="checkbox" checked={standardSplit} onChange={event=>setStandardSplit(event.target.checked)}/> Jedan uređaj, do 3 m instalacije, pristupačan položaj i spremno napajanje</label>}
      </div>
      <div className={styles.result} aria-live="polite">
        {scope==="laminate"?<>
          {result.kind==="range"?<><div className="calc-price">{result.workdays.join("–")} radna dana</div>{result.acclimationHours>0&&<p><strong>Prije polaganja: primjerice još {result.acclimationHours} sati aklimatizacije</strong>To je uvjet iz uputa za prikazani Quick-Step proizvod. Provjeri upute za svoj laminat; čekanje nije dio radnih dana.</p>}<p>Za jednu prostoriju 20–30 m². Bez ravnanja poda, uklanjanja stare obloge i čekanja na materijal.</p></>:result.kind==="empty"?<p>Unesi površinu prostorije, npr. 25 m².</p>:<p>Za veću, manju ili nepripremljenu prostoriju nemamo podržan raspon. Prvo provjeri podlogu i opseg s izvođačem.</p>}
          <p><a href="https://parketarosijek.com.hr/postavljanje-laminata/" target="_blank" rel="noreferrer">Parketar Osijek · trajanje polaganja</a><br/><a href="https://int.quick-step.com/-/media/imported%20assets/flooring/8/6/f/installation%20instructionsqsstandard%20laminatev2017enpdf261039.ashx?filename=Installation+instructions+Quick-Step+Laminate+-+LMP.pdf&rev=2d82cd2d1e7c4648bdae8452de050dfb&type=original#page=1" target="_blank" rel="noreferrer">Quick-Step · upute za aklimatizaciju</a></p>
        </>:scope==="paint"?<>
          {paint.kind==="range"?<><div className="calc-price">{paint.workdays.join("–")} radna dana</div><p>Dva premaza u jednoj prostoriji do 20 m² tlocrta, uz laku pripremu. Površina tlocrta nije kvadratura za obračun bojanja zidova.</p><p>Za primjer proizvoda Chromos Latex Strong drugi sloj ide nakon 4–6 sati pri 20 °C i 65 % relativne vlage. Primijeni tehničke upute odabrane boje.</p></>:paint.kind==="empty"?<p>Unesi površinu prostorije, npr. 16 m².</p>:<p>Za veći prostor, vlagu ili opsežno gletanje potrebno je dogovoriti rok nakon pregleda.</p>}
          <p><a href="https://modifico.hr/cjenik/" target="_blank" rel="noreferrer">Modifico · primjer trajanja radova</a><br/><a href="https://www.chromos-svjetlost-sk.chromos-svjetlost.hr/upload_data/site_files/latex-strong.pdf#page=3" target="_blank" rel="noreferrer">Chromos · vrijeme između premaza</a></p>
        </>:<>
          {standardSplit?<><div className="calc-price">2–4 sata</div><p>Vrijeme montaže na lokaciji nakon dolaska ekipe. Ne uključuje čekanje termina, novu strujnu instalaciju, skelu ili posebni pristup.</p></>:<p>Za više uređaja, dužu trasu ili težak pristup trajanje mora procijeniti monter.</p>}
          <p><a href="https://lusar.hr/montaza" target="_blank" rel="noreferrer">LuSar · opseg standardne montaže</a><br/><a href="https://iskramont.hr/usluge/montaza-klima-uredaja/" target="_blank" rel="noreferrer">Iskramont · trajanje montaže</a></p>
        </>}
      </div>
    </div>
  </details>;
}
