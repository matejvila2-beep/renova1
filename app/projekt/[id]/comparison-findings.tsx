const formatEUR=(n:number)=>new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(n);
export type ComparisonFindings = {
 scope_matches?:boolean; scope_confirmed?:boolean; totals_match?:boolean;
 comparable?:boolean; price_difference?:number|null; missing_a?:string[]; missing_b?:string[];
 questions?:string[]; duplicate_count?:number;
};
export default function Findings({e}:{e:ComparisonFindings}){
 return <div className="notice" role="status" style={{marginTop:12}}>
  <strong>{e.comparable===true?"Usporedivo prema potvrđenim podacima":"Nema potvrđene usporedivosti — ne biraj samo prema cijeni."}</strong>
  <p>{e.scope_matches?"Stavke se podudaraju prema dostupnim podacima.":"Stavke, opseg ili materijali nisu jednoznačno usporedivi."} {e.scope_confirmed?"Potvrđen isti opseg i uvjeti prema tvom unosu.":"Isti cjelovit opseg, materijal i uvjeti nisu potvrđeni."}</p>
  <p>{e.totals_match?"Zbrojevi i PDV odgovaraju potvrđenim podacima.":"Provjeri PDV, zbrojeve i konačne iznose."}</p>
  {e.comparable===true&&typeof e.price_difference==="number"&&<p><strong>Razlika potvrđenih iznosa: {formatEUR(e.price_difference)}.</strong> Niži iznos nije preporuka izvođača.</p>}
  {([["A",e.missing_a],["B",e.missing_b]] as const).map(([label,rows])=>rows?.length?<div key={label}><h4>Stavke bez jednoznačnog parnjaka u ponudi {label}</h4><ul>{rows.map((row,i)=><li key={i} style={{overflowWrap:"anywhere"}}>{row}</li>)}</ul><p className="muted">Traži pojašnjenje: stavka može nedostajati ili imati drugačiji opseg.</p></div>:null)}
  {!!e.duplicate_count&&<p>Pronađene su ponovljene stavke. Provjeri jesu li dvaput obračunate ili namjerno razdvojene.</p>}
  {!!e.questions?.length&&<div><h4>Pitanja prije potpisa</h4><ul>{e.questions.map((q,i)=><li key={i}>{q}</li>)}</ul></div>}
  <small>RENOVA prikazuje dostupne podatke, ne donosi odluku umjesto tebe.</small>
 </div>;
}
