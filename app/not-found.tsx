import Link from "next/link";

export default function NotFound(){
 return <main className="page"><div className="wrap">
  <header className="pagehead">
   <p className="eyebrow">RENOVA</p>
   <h1 id="glavni-sadrzaj" tabIndex={-1}>Ova stranica nije dostupna.</h1>
   <p className="muted">Poveznica možda više ne vrijedi. Možeš se vratiti na početnu ili nastaviti s besplatnim alatima.</p>
  </header>
  <nav className="panel" aria-label="Nastavi na RENOVA-i" style={{display:"flex",flexWrap:"wrap",gap:10}}>
   <Link href="/" className="btn light">Početna</Link>
   <Link href="/kalkulator" className="btn lime">Besplatni kalkulator</Link>
   <Link href="/novi-projekt" className="btn light">Započni svoj projekt</Link>
  </nav>
 </div></main>;
}
