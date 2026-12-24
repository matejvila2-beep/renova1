"use client";
import Link from "next/link";
import {useState} from "react";
import {createClient} from "@/lib/supabase/client";

const templates:Record<string,{phase:string;title:string;weight:number;days:number;duration:number;costPerM2:number}[]> = {
 "Stan":[
  {phase:"Priprema",title:"Izmjera prostora i zaštita postojećih površina",weight:1,days:0,duration:2,costPerM2:2},
  {phase:"Rušenje",title:"Demontaža i odvoz postojećih obloga",weight:2,days:3,duration:4,costPerM2:18},
  {phase:"Instalacije",title:"Provjera i izvedba elektroinstalacija",weight:2,days:8,duration:5,costPerM2:22},
  {phase:"Instalacije",title:"Provjera i izvedba vodovoda i odvodnje",weight:2,days:13,duration:4,costPerM2:18},
  {phase:"Građevinski radovi",title:"Zidarski, gipskartonski i pripremni radovi",weight:2,days:17,duration:7,costPerM2:28},
  {phase:"Podovi i keramika",title:"Hidroizolacija i polaganje keramike",weight:3,days:24,duration:7,costPerM2:38},
  {phase:"Podovi i keramika",title:"Priprema i postavljanje podnih obloga",weight:2,days:31,duration:5,costPerM2:24},
  {phase:"Stolarija",title:"Ugradnja vrata i završne stolarije",weight:1,days:36,duration:3,costPerM2:12},
  {phase:"Bojanje i završni radovi",title:"Gletanje, bojanje i završna obrada",weight:2,days:39,duration:6,costPerM2:18},
  {phase:"Namještaj i oprema",title:"Montaža rasvjete, namještaja i opreme",weight:2,days:45,duration:5,costPerM2:25},
  {phase:"Ostalo",title:"Završno čišćenje i primopredaja",weight:1,days:50,duration:2,costPerM2:3}
 ],
 "Kuća":[
  {phase:"Priprema",title:"Pregled objekta, izmjera i organizacija gradilišta",weight:1,days:0,duration:3,costPerM2:3},
  {phase:"Rušenje",title:"Demontaža i uklanjanje dotrajalih dijelova",weight:2,days:4,duration:6,costPerM2:20},
  {phase:"Instalacije",title:"Elektroinstalacije i razvod",weight:2,days:10,duration:7,costPerM2:24},
  {phase:"Instalacije",title:"Vodovod, odvodnja i grijanje",weight:2,days:17,duration:8,costPerM2:28},
  {phase:"Građevinski radovi",title:"Zidarski i izolacijski radovi",weight:3,days:25,duration:12,costPerM2:55},
  {phase:"Podovi i keramika",title:"Estrih, keramika i podne obloge",weight:3,days:37,duration:10,costPerM2:48},
  {phase:"Stolarija",title:"Ugradnja vanjske i unutarnje stolarije",weight:2,days:47,duration:7,costPerM2:35},
  {phase:"Bojanje i završni radovi",title:"Gletanje, bojanje i završne obrade",weight:2,days:54,duration:8,costPerM2:22},
  {phase:"Namještaj i oprema",title:"Montaža opreme i završno uređenje",weight:1,days:62,duration:6,costPerM2:28},
  {phase:"Ostalo",title:"Završni pregled i primopredaja",weight:1,days:68,duration:2,costPerM2:3}
 ],
 "Kupaonica":[
  {phase:"Priprema",title:"Izmjera i zaštita prostora",weight:1,days:0,duration:1,costPerM2:3},
  {phase:"Rušenje",title:"Demontaža sanitarija i uklanjanje keramike",weight:2,days:1,duration:2,costPerM2:35},
  {phase:"Instalacije",title:"Nove vodovodne i elektroinstalacije",weight:3,days:3,duration:3,costPerM2:75},
  {phase:"Građevinski radovi",title:"Priprema podloge i hidroizolacija",weight:2,days:6,duration:2,costPerM2:45},
  {phase:"Podovi i keramika",title:"Polaganje podne i zidne keramike",weight:3,days:8,duration:4,costPerM2:95},
  {phase:"Stolarija",title:"Ugradnja vrata i detalja",weight:1,days:12,duration:1,costPerM2:15},
  {phase:"Namještaj i oprema",title:"Montaža sanitarija, slavina i namještaja",weight:2,days:13,duration:2,costPerM2:85},
  {phase:"Ostalo",title:"Silikoniranje, testiranje i čišćenje",weight:1,days:15,duration:1,costPerM2:10}
 ],
 "Kuhinja":[
  {phase:"Priprema",title:"Izmjera i plan rasporeda kuhinje",weight:1,days:0,duration:2,costPerM2:4},
  {phase:"Rušenje",title:"Demontaža stare kuhinje i obloga",weight:2,days:2,duration:2,costPerM2:25},
  {phase:"Instalacije",title:"Prilagodba vode, odvoda i elektrike",weight:2,days:4,duration:3,costPerM2:55},
  {phase:"Građevinski radovi",title:"Priprema zidova i podloge",weight:1,days:7,duration:2,costPerM2:20},
  {phase:"Podovi i keramika",title:"Postavljanje podne obloge i zidne zaštite",weight:2,days:9,duration:3,costPerM2:55},
  {phase:"Bojanje i završni radovi",title:"Bojanje i završna obrada",weight:1,days:12,duration:2,costPerM2:15},
  {phase:"Namještaj i oprema",title:"Montaža kuhinje, uređaja i rasvjete",weight:3,days:14,duration:4,costPerM2:120},
  {phase:"Ostalo",title:"Podešavanje, testiranje i čišćenje",weight:1,days:18,duration:1,costPerM2:8}
 ]
};
function addDays(date:Date,days:number){const next=new Date(date);next.setDate(next.getDate()+days);return next.toISOString().slice(0,10);}
export default function NoviProjekt(){
 const [title,setTitle]=useState("");const [type,setType]=useState("Stan");const [city,setCity]=useState("");const [area,setArea]=useState("");const [budget,setBudget]=useState("");const [description,setDescription]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const preview=templates[type]||templates.Stan;
 const estimate=preview.reduce((sum,item)=>sum+item.costPerM2*Number(area||0),0);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage("");
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){location.href="/prijava";return;}
   const {data,error}=await db.from("projects").insert({client_id:user.id,title,property_type:type,city,area_m2:Number(area),budget_eur:budget?Number(budget):null,description,status:"open"}).select("id").single();
   if(error)throw error;
   const start=new Date();const rows=preview.map(item=>({project_id:data.id,created_by:user.id,phase:item.phase,title:item.title,weight:item.weight,planned_start:addDays(start,item.days),planned_end:addDays(start,item.days+item.duration),estimated_cost_eur:Number((item.costPerM2*Number(area)).toFixed(2))}));
   const {error:taskError}=await db.from("project_tasks").insert(rows);
   if(taskError){setMessage("Projekt je kreiran, ali automatski plan nije spremljen: "+taskError.message);location.href="/projekt/"+data.id;return;}
   location.href="/projekt/"+data.id;
  }catch(e){setMessage(e instanceof Error?e.message:"Greška pri kreiranju projekta.");}
  finally{setBusy(false);}
 }
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/dashboard">← Nadzorna ploča</Link></nav><header className="pagehead"><div className="eyebrow">Pokreni projekt</div><h1>Što želiš renovirati?</h1><p className="muted">RENOVA će pripremiti početni plan radova i okvirnu procjenu troškova. Sve stavke kasnije možeš prilagoditi.</p></header><div className="panel"><form className="form" onSubmit={submit}><div className="field"><label>Naziv projekta</label><input required minLength={3} value={title} onChange={e=>setTitle(e.target.value)}/></div><div className="grid2"><div className="field"><label>Vrsta prostora</label><select value={type} onChange={e=>setType(e.target.value)}><option>Stan</option><option>Kuća</option><option>Kupaonica</option><option>Kuhinja</option></select></div><div className="field"><label>Grad</label><input required value={city} onChange={e=>setCity(e.target.value)}/></div></div><div className="grid2"><div className="field"><label>Površina m²</label><input type="number" min="1" required value={area} onChange={e=>setArea(e.target.value)}/></div><div className="field"><label>Budžet €</label><input type="number" min="0" value={budget} onChange={e=>setBudget(e.target.value)}/></div></div><div className="field"><label>Opis radova</label><textarea value={description} onChange={e=>setDescription(e.target.value)}/></div><div className="panel"><h3>Predloženi plan · {preview.length} zadataka</h3><p className="muted">Planirani rokovi računaju se od danas i služe kao početni raspored, ne kao ugovoreni rokovi izvođača.</p><div className="list">{preview.map((item,index)=><div className="item" key={item.title}><div><strong>{index+1}. {item.title}</strong><p className="muted">{item.phase} · {item.days}.–{item.days+item.duration}. dan</p></div><strong>{(item.costPerM2*Number(area||0)).toLocaleString("hr-HR",{maximumFractionDigits:0})} €</strong></div>)}</div><div className="calc-result">{estimate.toLocaleString("hr-HR",{maximumFractionDigits:0})} €</div><small className="muted">Informativna procjena na temelju internih orijentacijskih iznosa po m². Zatraži ponude izvođača za stvarne cijene.</small></div><button disabled={busy}>{busy?"Kreiram plan…":"Objavi projekt i izradi plan"}</button>{message&&<div className="notice error">{message}</div>}</form></div></div></main>;
}