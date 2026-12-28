import {notFound} from "next/navigation";
import {walkInExamples} from "@/lib/walkin-advice-fixtures";

export default async function WalkInTrial({searchParams}:{searchParams:Promise<{example?:string|string[]}>}){
 if(process.env.NODE_ENV!=="development")notFound();
 const id=(await searchParams).example;
 const example=walkInExamples.find(entry=>entry.id===id)??walkInExamples[0];
 return <main className="page"><div className="wrap">
  <header className="pagehead"><p className="eyebrow">INTERNA PROBA · IZMIŠLJENI PRIMJERI</p><h1 id="glavni-sadrzaj">Pitaj RENOVU za svoj prostor</h1>
   <p>Može li ovdje walk-in tuš? Ovo je probni prikaz savjeta, ne AI analiza fotografije, vizualizacija ni potvrda izvedivosti. Nema slanja fotografija.</p>
  </header>
  <nav aria-label="Ogledni primjeri" style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:16}}>
  {walkInExamples.map(entry=><a key={entry.id} className="btn light" href={"?example="+entry.id} aria-current={entry.id===example.id?"page":undefined} style={{minHeight:44}}>{entry.label}</a>)}
  </nav>
  <article className="panel" aria-labelledby="example-situation"><h2 id="example-situation">{example.label}</h2>
   <h3>Što je vidljivo u oglednom primjeru</h3><ul>{example.observations.map(item=><li key={item}>{item}</li>)}</ul>
   <h3>Što ne znamo bez provjere</h3><ul>{example.unknowns.map(item=><li key={item}>{item}</li>)}</ul>
   <h3>Sljedeći korak</h3><p>{example.direction}</p>
   <h3>Pitanje za izvođača</h3><p>{example.question}</p>
  </article>
 </div></main>;
}
