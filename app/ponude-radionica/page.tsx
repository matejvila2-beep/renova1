import Link from "next/link";
import {quoteAccess} from "./access";
import Workbench from "./workbench";

export const metadata={title:"Radionica ponuda",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function Page(){
 const access=await quoteAccess();
 if(access.status!==200)return <main className="page"><div className="wrap"><h1>Radionica ponuda</h1><p>{access.status===401?"Prijavi se potvrđenim računom izvođača.":"Radionica je dostupna izvođačima s aktivnim paketom RENOVA Pro."}</p><Link className="btn" href={access.status===401?"/prijava?role=contractor&next=%2Fponude-radionica":"/pretplata"}>{access.status===401?"Prijava":"Paketi RENOVA"}</Link></div></main>;
 const {data,error}=await access.db.from("contractor_quote_templates").select("id,title,items").order("created_at",{ascending:false}).limit(20);
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/dashboard">Nadzorna ploča</Link></nav><h1>Radionica ponuda</h1><p>Pripremi ponudu za svog klijenta, neovisno o RENOVA projektima. Podaci se ne spremaju, a ponudu dijeliš samostalno.</p>{error&&<p role="status">Predlošci nisu dostupni. Stavke možeš unijeti ručno.</p>}<Workbench templates={data??[]}/></div></main>;
}
