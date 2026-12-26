import Link from "next/link";
import {headers} from "next/headers";
import {quoteAssistantMode} from "./ai-quote.server";
import {quoteAccess} from "./access";
import Workbench from "./workbench";

export const metadata={title:"Radionica ponuda",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function Page(){
 const access=await quoteAccess();
 if(access.status!==200)return <main className="page"><div className="wrap"><h1>Radionica ponuda</h1><p>{access.status===401?"Prijavi se potvrđenim računom izvođača.":access.status===503?"Radionica je trenutačno nedostupna. Pokušaj ponovno.":"Radionica je dostupna izvođačima s aktivnim paketom RENOVA Pro."}</p><Link className="btn" href={access.status===401?"/prijava?role=contractor&next=%2Fponude-radionica":"/pretplata"}>{access.status===401?"Prijava":"Paketi RENOVA"}</Link></div></main>;
 const mode=quoteAssistantMode((await headers()).get("host"));
 const aiMode=mode&&(mode.kind==="local"||mode.userId===access.userId)?mode.kind:null;
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/dashboard">Nadzorna ploča</Link></nav><h1>Radionica ponuda</h1><p>Pripremi ponudu za svog klijenta, neovisno o RENOVA projektima. Nacrt i podaci klijenta ne spremaju se, a ponudu dijeliš samostalno. Ako želiš, u privatni predložak spremiš samo stavke za ponovnu upotrebu.</p><Workbench aiMode={aiMode}/></div></main>;
}
