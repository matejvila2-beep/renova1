"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {planClient} from "./browser";
import PlanForm from "./plan-form";
import {parseProjectArea} from "@/lib/project-form-numbers";
import CalculatorTransferReview from "@/app/components/calculator-transfer-review";
import {currentTransferPath,readCalculatorTransfer,requestedTransfer,transferHref,type CalculatorTransfer} from "@/lib/calculator-project-handoff";
import {blankPlan,plansTable,planFields,type Plan} from "./model";
import styles from "./diy.module.css";

const size=30;
export default function MyPlans(){
 const router=useRouter();
 const [starterArea,setStarterArea]=useState("");
 const [transfer,setTransfer]=useState<CalculatorTransfer|null>(null);
 const [transferMissing,setTransferMissing]=useState(false);
 const [plans,setPlans]=useState<Plan[]>([]);
 const [session,setSession]=useState<Extract<Awaited<ReturnType<typeof planClient>>,{kind:"ready"}>|null>(null);
 const [state,setState]=useState<"loading"|"ready"|"denied"|"error">("loading");
 const [index,setIndex]=useState(0),[total,setTotal]=useState(0),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;setState("loading");
  async function load(){
   try{
    const area=parseProjectArea(new URLSearchParams(location.search).get("surface")??"",1000);
    const path=currentTransferPath("/moji-planovi");
    const destination=area===null?path:path+(path.includes("?")?"&":"?")+"surface="+encodeURIComponent(String(area));
    const signed=await planClient(destination);if(!active||signed.kind==="redirect")return;
    if(signed.kind==="denied"){setState("denied");return;}
    const r=await signed.db.from(plansTable).select(planFields,{count:"exact"}).eq("owner_id",signed.userId).order("created_at",{ascending:false}).order("id",{ascending:false}).range(index*size,index*size+size-1);
    if(!active)return;
    if(r.error||r.count===null)throw Error();
    const pending=readCalculatorTransfer("private");setTransfer(pending);setTransferMissing(Boolean(requestedTransfer(location.search)&&!pending));
    setPlans((r.data||[]) as Plan[]);setTotal(r.count);setStarterArea(area===null?"":String(area).replace(".",","));setSession(signed);setState("ready");
   }catch{if(active)setState("error");}
  }
  void load();return()=>{active=false;};
 },[index,retry]);
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA.</Link><Link href="/dashboard">← Moj pregled</Link></nav>
  <header className="pagehead">
   <div className="eyebrow">SAMO ZA TEBE</div><h1 id="glavni-sadrzaj" tabIndex={-1}>Moji privatni projekti</h1>
   <p className="muted">Isplaniraj radove, bilježi poteškoće i troškove. Ništa se ne objavljuje i ne šalje izvođačima.</p>
  </header>
  {state==="loading"?<p role="status">Učitavamo privatne projekte…</p>:state==="denied"?<p role="alert">Privatni projekti dostupni su klijentskim računima.</p>:state==="error"?<div className="panel"><p role="alert">Privatni projekti trenutačno nisu dostupni.</p><button type="button" className="light" onClick={()=>setRetry(x=>x+1)}>Pokušaj ponovno</button></div>:<>
   {transfer&&<CalculatorTransferReview transfer={transfer} title="Odaberi privatni projekt" description="Otvori postojeći ili kreiraj novi projekt. Tamo potvrđuješ dodavanje popisa kao zadataka. Ništa se ne šalje izvođačima.">
    <div className={styles.actions}>{plans.length>0&&<a href="#saved-diy-plans" className="btn">Odaberi postojeći</a>}<a href="#create-diy-plan" className={plans.length>0?"btn light":"btn"}>Kreiraj novi</a></div>
   </CalculatorTransferReview>}
   {transferMissing&&<p className="notice" role="status">Popis više nije dostupan u ovoj kartici. <Link href="/kalkulator">Otvori kalkulator</Link></p>}
   <section className={"panel "+styles.standout} aria-labelledby="create-diy-plan">
    <h2 id="create-diy-plan">Novi privatni projekt</h2>
    <PlanForm initial={{...blankPlan,area:starterArea}} revealArea={Boolean(starterArea)} action="Kreiraj privatni projekt" onSave={async values=>{
     if(!session)throw Error();
     const saved=await session.db.from(plansTable).insert(values).select("id").single();
     if(saved.error||!saved.data)throw Error();
     const path="/moji-planovi/"+encodeURIComponent(saved.data.id);
     router.push(transfer?transferHref(path,transfer.id):path);
    }}/>
   </section>
   <section className="section" aria-labelledby="saved-diy-plans">
    <h2 id="saved-diy-plans">Spremljeni projekti</h2>
    {plans.length>0?<ul className={styles.entries}>{plans.map(plan=><li className="item" key={plan.id}><Link className="btn light" href={transfer?transferHref("/moji-planovi/"+plan.id,transfer.id):"/moji-planovi/"+plan.id}>{plan.title} ↗</Link></li>)}</ul>:<p className="muted">Još nema spremljenih privatnih projekata.</p>}
    {total>size&&<div className={styles.actions}><button type="button" disabled={index===0} className="light" onClick={()=>setIndex(x=>x-1)}>Prethodna stranica</button><span>Stranica {index+1} od {Math.ceil(total/size)}</span><button type="button" disabled={(index+1)*size>=total} className="light" onClick={()=>setIndex(x=>x+1)}>Sljedeća stranica</button></div>}
   </section>
  </>}
 </div></main>;
}
