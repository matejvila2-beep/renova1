"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Audience="client"|"contractor";
type Interval="month"|"year";
const euro=(n:number)=>n.toLocaleString("hr-HR",{minimumFractionDigits:2,maximumFractionDigits:2});
const contractorPlans=[
 {id:"free",name:"FREE",monthly:0,annual:0,tag:"Za početak",description:"Uredi profil, upoznaj RENOVA-u i odgovori na prve upite.",features:["Javni profil izvođača","Primanje upita za projekte","Slanje osnovnih ponuda","Razgovor s klijentima nakon povezivanja","Praćenje aktivnih projekata"],cta:"Započni besplatno"},
 {id:"start",name:"START",monthly:4.99,annual:49.90,tag:"Za male obrte",description:"Manje administracije i profesionalnije ponude.",features:["Sve iz FREE paketa","AI pomoćnik za sastavljanje ponuda","AI vizualizacije prostora","Više fotografija radova","Osnovna statistika profila"],cta:"Odaberi START"},
 {id:"pro",name:"PRO",monthly:9.99,annual:99.90,tag:"Najpopularniji",description:"Za izvođače koji žele više kvalitetnih upita i bolju vidljivost.",features:["Sve iz START paketa","Istaknut profil u imeniku","Napredna statistika i praćenje interesa","Napredni AI alati za ponude","Prioritetna vidljivost u relevantnim pretragama"],cta:"Odaberi PRO",featured:true},
 {id:"business",name:"BUSINESS",monthly:19.99,annual:199.90,tag:"Za timove",description:"Za tvrtke koje vode više ljudi i više gradilišta.",features:["Sve iz PRO paketa","Više članova tima","Pregled poslovanja na jednom mjestu","Napredna poslovna analitika","Prioritetna podrška za poslovni račun"],cta:"Odaberi BUSINESS"}
];
const clientPlans=[
 {id:"free",name:"FREE",monthly:0,annual:0,tag:"Uvijek besplatno",description:"Sve osnovno za sigurnije planiranje renovacije.",features:["Objava projekata i primanje ponuda","Razgovor i dogovori s izvođačima","Usporedba pristiglih ponuda","Osnovna procjena troškova i trajanja","Praćenje faza, rokova i budžeta"],cta:"Koristi besplatno"},
 {id:"plus",name:"PLUS",monthly:5.99,annual:59.90,tag:"Za ozbiljno planiranje",description:"Dodatna kontrola troškova prije nego što prihvatiš ponudu.",features:["Sve iz FREE paketa","Detaljna AI analiza do 5 vanjskih ponuda mjesečno","PDF izvještaj s rizicima i pitanjima za izvođača","Upozorenja na neuobičajene cijene i stavke koje nedostaju","Napredna usporedba ponuda i spremljeni projekti"],cta:"Uskoro dostupno"},
 {id:"premium",name:"PREMIUM",monthly:9.99,annual:99.90,tag:"Za veće renovacije",description:"Više AI provjera i detaljniji pregled više projekata.",features:["Sve iz PLUS paketa","Do 15 AI analiza ponuda mjesečno","Napredni PDF izvještaji za više izvođača","Detaljnije praćenje odstupanja budžeta i rokova","Prioritetna obrada AI analiza"],cta:"Uskoro dostupno",featured:true}
];
export default function Pretplata(){
 const [audience,setAudience]=useState<Audience>("contractor");
 const [yearly,setYearly]=useState(false);
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 const [isLoggedIn,setIsLoggedIn]=useState(false);
 const [currentPlan,setCurrentPlan]=useState<any>(null);
 const [loadingPlan,setLoadingPlan]=useState(true);
 const autoStarted=useRef(false);
 useEffect(()=>{
  const db=createClient();
  const q=new URLSearchParams(window.location.search);
  const requested=q.get("audience");
  if(requested==="client"||requested==="contractor")setAudience(requested);
  void db.auth.getSession().then(async({data})=>{
   setIsLoggedIn(!!data.session);
   if(data.session){
    const {data:{user}}=await db.auth.getUser();
    const {data:profile}=await db.from("profiles").select("role").eq("id",user?.id||"").maybeSingle();
    if(profile?.role==="client"||profile?.role==="contractor")setAudience(profile.role);
    if(profile?.role==="contractor"){
     const {data:sub}=await db.from("contractor_subscriptions").select("plan,billing_interval,status,current_period_end,cancel_at_period_end").eq("contractor_id",user?.id||"").maybeSingle();
     setCurrentPlan(sub||null);
    }
   }
   setLoadingPlan(false);
  });
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setIsLoggedIn(!!session));
  if(q.get("checkout")==="success")setNotice("Stripe je vratio potvrdu naplate. Paket se aktivira tek nakon što RENOVA obradi potpisani webhook.");
  if(q.get("checkout")==="cancel")setNotice("Plaćanje je otkazano. Nije izvršena naplata.");
  const selected=q.get("select");
  if(selected&&["start_month","start_year","pro_month","pro_year","business_month","business_year"].includes(selected)&&!autoStarted.current){
   autoStarted.current=true;const [plan,interval]=selected.split("_");void choosePlan(plan,interval as Interval);
  }
  return()=>subscription.unsubscribe();
 },[]);
 async function choosePlan(planId:string,intervalOverride?:Interval){
  const interval=intervalOverride||(yearly?"year":"month");
  if(planId==="free"){
   try{const db=createClient();const {data:{session}}=await db.auth.getSession();if(!session){window.location.href="/prijava?role=contractor&next=%2Fdashboard";return;}const {data:{user}}=await db.auth.getUser();const {data:profile,error}=await db.from("profiles").select("role").eq("id",user?.id||"").maybeSingle();if(error)throw error;if(profile?.role!=="contractor"){setNotice("Besplatni izvođački paket namijenjen je računima izvođača.");return;}window.location.href="/dashboard";}catch(e){setNotice(e instanceof Error?e.message:"Ne mogu otvoriti besplatni paket.");}return;
  }
  setBusy(planId);setNotice("");
  try{
   const db=createClient();const {data:{session}}=await db.auth.getSession();const priceKey=planId+"_"+interval;
   if(!session){window.location.href="/prijava?role=contractor&next="+encodeURIComponent("/pretplata?audience=contractor&select="+priceKey);return;}
   const {data:{user}}=await db.auth.getUser();const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",user?.id||"").maybeSingle();if(profileError)throw profileError;
   if(profile?.role!=="contractor")throw new Error("Ovi Stripe paketi trenutačno su namijenjeni izvođačima.");
   const response=await fetch("/api/billing/checkout",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({priceKey})});
   const result=await response.json().catch(()=>({}));if(!response.ok||!result.url)throw new Error(result.error||"Nije moguće otvoriti Stripe naplatu.");window.location.href=result.url;
  }catch(e){setNotice(e instanceof Error?e.message:"Dogodila se greška pri pokretanju naplate.");}finally{setBusy("");}
 }
 async function manageSubscription(){
  setBusy("portal");setNotice("");
  try{const db=createClient();const {data:{session}}=await db.auth.getSession();if(!session){window.location.href="/prijava?role=contractor&next=%2Fdashboard";return;}const response=await fetch("/api/billing/portal",{method:"POST",headers:{Authorization:"Bearer "+session.access_token}});const result=await response.json().catch(()=>({}));if(!response.ok||!result.url)throw new Error(result.error||"Portal pretplate trenutačno nije dostupan.");window.location.href=result.url;}catch(e){setNotice(e instanceof Error?e.message:"Ne mogu otvoriti upravljanje pretplatom.");}finally{setBusy("");}
 }
 const plans=audience==="contractor"?contractorPlans:clientPlans;
 const planName=currentPlan?.plan?.toUpperCase()||"FREE";
 return <main className="page"><div className="wrap">
  <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><div className="navlinks">{isLoggedIn?<Link className="btn light" href="/dashboard">Moj račun</Link>:<Link className="btn light" href="/prijava">Prijava</Link>}</div></nav>
  <header className="membership-hero"><div className="eyebrow">PAKETI PREMA TVOJOJ ULOZI</div><h1>{audience==="contractor"?"Više kvalitetnih poslova. Manje administracije.":"Pametnije odluke. Manje neugodnih iznenađenja."}</h1><p>{audience==="contractor"?"Odaberi alate koji ti štede vrijeme, profesionaliziraju ponude i pomažu da dođeš do više klijenata.":"Osnovno korištenje RENOVE ostaje besplatno. Plaćaš samo dodatnu pomoć koja ti donosi veću sigurnost i bolju kontrolu renovacije."}</p>
   <div className="membership-tabs" role="group" aria-label="Vrsta RENOVA računa"><button className={audience==="client"?"active":""} onClick={()=>{setAudience("client");setNotice("");}}>Za klijente</button><button className={audience==="contractor"?"active":""} onClick={()=>{setAudience("contractor");setNotice("");}}>Za izvođače</button></div>
   {audience==="contractor"&&<div className="membership-billing"><button className={!yearly?"active":""} onClick={()=>setYearly(false)}>Mjesečno</button><button className={yearly?"active":""} onClick={()=>setYearly(true)}>Godišnje · 2 mj. gratis</button></div>}
  </header>
  {audience==="contractor"&&currentPlan&&<div className="membership-current"><div><strong>Tvoj trenutačni paket: {planName}</strong><p>Status: {currentPlan.status==="active"?"Aktivan":currentPlan.status==="trialing"?"Probno razdoblje":currentPlan.status==="past_due"?"Plaćanje kasni":currentPlan.status} · {currentPlan.cancel_at_period_end?"Otkazivanje na kraju razdoblja":currentPlan.current_period_end?"Obnavlja se "+new Date(currentPlan.current_period_end).toLocaleDateString("hr-HR"):""}</p></div><button className="btn light" onClick={()=>void manageSubscription()} disabled={busy==="portal"}>{busy==="portal"?"Otvaram…":"Upravljaj pretplatom"}</button></div>}
  {notice&&<div className="notice" role="status" style={{maxWidth:900,margin:"0 auto 20px"}}>{notice}</div>}
  {audience==="client"&&<section className="one-off-analysis"><div><span className="membership-tag">BEZ PRETPLATE</span><h2>Provjeri jednu ponudu</h2><p>Pošalji PDF ili fotografiju ponude. RENOVA će pregledati cijene, stavke koje nedostaju, moguće rizike i pitanja koja vrijedi postaviti izvođaču.</p><small>Jednokratno plaćanje · nema automatske obnove · plaćaš samo kada želiš analizu.</small></div><div className="one-off-price"><strong>2,99 €</strong><span>po analizi</span><Link className="btn lime" href="/dashboard">Učitaj ponudu u projektu →</Link></div></section>}
  <section className={"membership-grid "+(audience==="contractor"?"is-contractor":"is-client")}>
   {plans.map((p:any)=><article className={"membership-card"+(p.featured?" is-featured":"")} key={p.id}>
    <div className="membership-card-top"><span className="membership-tag">{p.tag}</span>{p.featured&&<span className="membership-recommended">PREPORUKA</span>}</div>
    <div className="num">{p.name}</div><h2>{yearly&&audience==="contractor"?(p.annual===0?"0 €":euro(p.annual)+" €"):(p.monthly===0?"0 €":euro(p.monthly)+" €")}</h2>
    <p className="membership-period">{p.monthly===0?"zauvijek besplatno":yearly&&audience==="contractor"?"godišnje · "+euro(p.annual/12)+" €/mj. u prosjeku":"mjesečno"}</p>
    <p className="membership-description">{p.description}</p><ul>{p.features.map((feature:string)=><li key={feature}>{feature}</li>)}</ul>
    {audience==="contractor"?<button className={p.featured?"btn lime":"btn"} disabled={busy!==""} onClick={()=>void choosePlan(p.id)}>{busy===p.id?"Otvaram…":p.cta+" →"}</button>:<button className={p.id==="free"?"btn":"btn light"} disabled={p.id!=="free"} onClick={()=>{if(p.id==="free")window.location.href="/novi-projekt";}}>{p.id==="free"?"Započni besplatno →":"Uskoro dostupno"}</button>}
   </article>)}
  </section>
  {audience==="client"?<section className="membership-explainer"><div><div className="eyebrow">BEZ SKRIVENIH NAKNADA</div><h2>Renovacija ne smije postati skuplja samo zato što koristiš RENOVA-u.</h2><p>Objava projekta, primanje ponuda, osnovna usporedba, razgovor s izvođačem i praćenje dogovorenih faza ostaju besplatni. Jednokratna provjera od 2,99 € namijenjena je onima koji žele samo provjeriti jednu ponudu. PLUS za 5,99 € i PREMIUM za 9,99 € mjesečno imaju smisla tek ako redovito analiziraš više ponuda ili vodiš više projekata.</p><small>Sve klijentske cijene i naplata su u pripremi. Trenutačno se ništa ne naplaćuje.</small></div><div className="membership-value-list"><strong>Što nikad ne zaključavamo iza pretplate?</strong><span>✓ Objavu projekta i osnovno pronalaženje izvođača</span><span>✓ Razgovor i dogovor s odabranim izvođačem</span><span>✓ Pregled prihvaćene ponude i statusa projekta</span><span>✓ Osnovne sigurnosne i privatnosne funkcije</span></div></section>:<section className="membership-explainer"><div><div className="eyebrow">ULAGANJE U POSLOVANJE</div><h2>Plati paket kad ti koristi donose više nego što košta.</h2><p>FREE je dovoljan za početak. START štedi vrijeme na ponudama. PRO ulaže u vidljivost i analitiku. BUSINESS je za timove koji žele pregled nad većim brojem poslova.</p><small>Prikazane cijene su planirane cijene pretplate. Online naplata ostaje isključena dok RENOVA ne završi testiranje i aktivaciju Stripe naplate.</small></div><div className="membership-value-list"><strong>Načela RENOVA pretplate</strong><span>✓ Jasna cijena prije plaćanja</span><span>✓ Bez automatskog prelaska na skuplji paket</span><span>✓ Upravljanje i otkazivanje kroz portal kada naplata bude aktivna</span><span>✓ Osnovni profil i primanje upita ostaju dostupni besplatno</span></div></section>}
  <section className="section"><div className="band"><div><div className="eyebrow" style={{color:"#d8f36a"}}>RENOVA</div><h2>{audience==="contractor"?"Prvo izgradi povjerenje. Zatim ubrzaj rast.":"Prvo pronađi dobrog izvođača. Dodatne alate uzmi kad ti trebaju."}</h2><p>{audience==="contractor"?"Kreni besplatno i prijeđi na paket kada ti dodatne mogućnosti počnu donositi vrijednost.":"Ne moraš plaćati da bi započeo renovaciju. Dodatni paket je izbor, a ne uvjet."}</p></div><Link className="btn lime" href={audience==="contractor"?"/prijava?role=contractor":"/novi-projekt"}>{audience==="contractor"?"Otvori izvođački račun ↗":"Pokreni projekt ↗"}</Link></div></section>
  <p className="membership-footnote">Cijene su iskazane u EUR. Jednokratna analiza planirana je po cijeni 2,99 €. PLUS 5,99 €/mj. i PREMIUM 9,99 €/mj. su prijedlozi. Konačna cijena i porezni tretman prikazat će se prije naplate. Pretplata ne jamči broj upita, prihvaćanje ponude ni kvalitetu izvedbe.</p>
 </div></main>;
}
