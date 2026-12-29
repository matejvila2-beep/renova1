"use client";
import Link from "next/link";
import {knownCalculatorCity} from "@/lib/calculator-cities";
import CompactDetails from "../projekt/compact-details";
import { readPilotDescription } from "@/lib/osijek-pilot-transfer";
import CalculatorTransferReview from "@/app/components/calculator-transfer-review";
import {appendInquiryTransfer,clearCalculatorTransfer,readCalculatorTransfer,requestedTransfer,type CalculatorTransfer} from "@/lib/calculator-project-handoff";
import BriefQuestions from "./brief-questions";
import {useEffect,useRef,useState} from "react";
import {parseProjectArea,parseProjectBudget} from "@/lib/project-form-numbers";
import {createClient} from "@/lib/supabase/client";
import { formatPilotBrief, parsePilotBrief } from "@/lib/osijek-bathroom-pilot";

const templates:Record<string,{phase:string;title:string;weight:number;days:number;duration:number}[]> = {
 "Stan":[
  {phase:"Priprema",title:"Izmjera prostora i zaštita postojećih površina",weight:1,days:0,duration:2},
  {phase:"Rušenje",title:"Demontaža i odvoz postojećih obloga",weight:2,days:3,duration:4},
  {phase:"Instalacije",title:"Provjera i izvedba elektroinstalacija",weight:2,days:8,duration:5},
  {phase:"Instalacije",title:"Provjera i izvedba vodovoda i odvodnje",weight:2,days:13,duration:4},
  {phase:"Građevinski radovi",title:"Zidarski, gipskartonski i pripremni radovi",weight:2,days:17,duration:7},
  {phase:"Podovi i keramika",title:"Hidroizolacija i polaganje keramike",weight:3,days:24,duration:7},
  {phase:"Podovi i keramika",title:"Priprema i postavljanje podnih obloga",weight:2,days:31,duration:5},
  {phase:"Stolarija",title:"Ugradnja vrata i završne stolarije",weight:1,days:36,duration:3},
  {phase:"Bojanje i završni radovi",title:"Gletanje, bojanje i završna obrada",weight:2,days:39,duration:6},
  {phase:"Namještaj i oprema",title:"Montaža rasvjete, namještaja i opreme",weight:2,days:45,duration:5},
  {phase:"Ostalo",title:"Završno čišćenje i primopredaja",weight:1,days:50,duration:2}
 ],
 "Kuća":[
  {phase:"Priprema",title:"Pregled objekta, izmjera i organizacija gradilišta",weight:1,days:0,duration:3},
  {phase:"Rušenje",title:"Demontaža i uklanjanje dotrajalih dijelova",weight:2,days:4,duration:6},
  {phase:"Instalacije",title:"Elektroinstalacije i razvod",weight:2,days:10,duration:7},
  {phase:"Instalacije",title:"Vodovod, odvodnja i grijanje",weight:2,days:17,duration:8},
  {phase:"Građevinski radovi",title:"Zidarski i izolacijski radovi",weight:3,days:25,duration:12},
  {phase:"Podovi i keramika",title:"Estrih, keramika i podne obloge",weight:3,days:37,duration:10},
  {phase:"Stolarija",title:"Ugradnja vanjske i unutarnje stolarije",weight:2,days:47,duration:7},
  {phase:"Bojanje i završni radovi",title:"Gletanje, bojanje i završne obrade",weight:2,days:54,duration:8},
  {phase:"Namještaj i oprema",title:"Montaža opreme i završno uređenje",weight:1,days:62,duration:6},
  {phase:"Ostalo",title:"Završni pregled i primopredaja",weight:1,days:68,duration:2}
 ],
 "Kupaonica":[
  {phase:"Priprema",title:"Izmjera i zaštita prostora",weight:1,days:0,duration:1},
  {phase:"Rušenje",title:"Demontaža sanitarija i uklanjanje keramike",weight:2,days:1,duration:2},
  {phase:"Instalacije",title:"Nove vodovodne i elektroinstalacije",weight:3,days:3,duration:3},
  {phase:"Građevinski radovi",title:"Priprema podloge i hidroizolacija",weight:2,days:6,duration:2},
  {phase:"Podovi i keramika",title:"Polaganje podne i zidne keramike",weight:3,days:8,duration:4},
  {phase:"Stolarija",title:"Ugradnja vrata i detalja",weight:1,days:12,duration:1},
  {phase:"Namještaj i oprema",title:"Montaža sanitarija, slavina i namještaja",weight:2,days:13,duration:2},
  {phase:"Ostalo",title:"Silikoniranje, testiranje i čišćenje",weight:1,days:15,duration:1}
 ],
 "Kuhinja":[
  {phase:"Priprema",title:"Izmjera i plan rasporeda kuhinje",weight:1,days:0,duration:2},
  {phase:"Rušenje",title:"Demontaža stare kuhinje i obloga",weight:2,days:2,duration:2},
  {phase:"Instalacije",title:"Prilagodba vode, odvoda i elektrike",weight:2,days:4,duration:3},
  {phase:"Građevinski radovi",title:"Priprema zidova i podloge",weight:1,days:7,duration:2},
  {phase:"Podovi i keramika",title:"Postavljanje podne obloge i zidne zaštite",weight:2,days:9,duration:3},
  {phase:"Bojanje i završni radovi",title:"Bojanje i završna obrada",weight:1,days:12,duration:2},
  {phase:"Namještaj i oprema",title:"Montaža kuhinje, uređaja i rasvjete",weight:3,days:14,duration:4},
  {phase:"Ostalo",title:"Podešavanje, testiranje i čišćenje",weight:1,days:18,duration:1}
 ]
};
const starterScopes:Record<string,readonly (readonly [string,string])[]>={
 Kupaonica:[["plocice","Pločice"],["instalacije","Instalacije"],["sanitarije","Sanitarije"],["cijela","Cijela kupaonica"]],
 Kuhinja:[["elementi","Kuhinjski elementi"],["pod","Pod i zidovi"],["instalacije","Instalacije"],["cijela","Cijela kuhinja"]],
 Stan:[["pod","Podovi"],["zidovi","Zidovi"],["instalacije","Instalacije"],["cijeli","Cijeli stan"]],
 "Kuća":[["interijer","Unutarnji radovi"],["fasada","Fasada"],["krov","Krov"],["instalacije","Instalacije"]],
};
function validStarterScopes(raw:string|null,room:string){const options=Object.hasOwn(starterScopes,room)?starterScopes[room]:starterScopes.Stan;const requested=(raw||"").split(",");return options.filter(([id])=>requested.includes(id)).slice(0,3);}
function validStarterArea(raw:string|null){const value=raw===null?null:parseProjectArea(raw,1000);return value===null?"":String(value);}
function addDays(date:Date,days:number){const next=new Date(date);next.setDate(next.getDate()+days);const year=next.getFullYear();const month=String(next.getMonth()+1).padStart(2,"0");const day=String(next.getDate()).padStart(2,"0");return year+"-"+month+"-"+day;}
const draftLifetime=12*60*60*1000;
const draftPrefix="renova:project-draft:v1:";
const draftBounds={title:120,type:20,city:100,area:15,budget:20,description:3000} as const;
type ProjectDraft=Record<keyof typeof draftBounds,string>;
function readProjectDraft(raw:string|null,userId:string,now:number):ProjectDraft|null{
 if(!raw||raw.length>8192)return null;
 try{
  const {version,owner,expiresAt,fields}=JSON.parse(raw);
  if(version!==1||owner!==userId||typeof expiresAt!=="number"||expiresAt<=now||expiresAt>now+draftLifetime||!fields||typeof fields!=="object")return null;
  if(!Object.entries(draftBounds).every(([key,limit])=>typeof fields[key]==="string"&&fields[key].length<=limit))return null;
  if(!["Stan","Kuća","Kupaonica","Kuhinja"].includes(fields.type))return null;
  return {title:fields.title,type:fields.type,city:fields.city,area:fields.area,budget:fields.budget,description:fields.description};
 }catch{return null;}
}
function hasProjectHandoff(params:URLSearchParams){
 return ["pilot","contractor","contractors","idea","style","room","city","scope","surface"].some(key=>params.has(key))||Boolean(parsePilotBrief(params));
}
export default function NoviProjekt(){
 const [targetContractor,setTargetContractor]=useState<string|null>(null);const [targetName,setTargetName]=useState("");const [contractors,setContractors]=useState<{user_id:string;company_name:string;service_areas:string[];services:string[]}[]>([]);const [selectedContractors,setSelectedContractors]=useState<string[]>([]);
 const [title,setTitle]=useState("");const [type,setType]=useState("Stan");const [city,setCity]=useState("");const [area,setArea]=useState("");const [budget,setBudget]=useState("");const [description,setDescription]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const [inspirationTitle,setInspirationTitle]=useState("");
 const [contractorListAttempt,setContractorListAttempt]=useState(0);
 const [contractorListState,setContractorListState]=useState<"loading"|"ready"|"error">("loading");
 const [calculatorTransfer,setCalculatorTransfer]=useState<CalculatorTransfer|null>(null);
 const [calculatorStatus,setCalculatorStatus]=useState("");
 const [calculatorApplied,setCalculatorApplied]=useState(false);
 const [pilotIntent,setPilotIntent]=useState(false);
 const [pilotTransfer,setPilotTransfer]=useState<{text:string|null;base:string}|null>(null);
 const [pilotTransferStatus,setPilotTransferStatus]=useState("");
 const [starterScope,setStarterScope]=useState<string[]>([]);
 const [briefCopy,setBriefCopy]=useState<{text:string;status:"copied"|"manual"}|null>(null);
 const [authState,setAuthState]=useState<"checking"|"guest"|"ready"|"error">("checking");
 const [draftOwner,setDraftOwner]=useState<string|null>(null);
 const [draftFound,setDraftFound]=useState(false);
 const [draftStatus,setDraftStatus]=useState("");
 const [draftBusy,setDraftBusy]=useState(false);
 const [draftEdited,setDraftEdited]=useState(false);
 const draftRevision=useRef(0);
 const [loginHref,setLoginHref]=useState("/prijava?role=client&next=%2Fnovi-projekt");
 function projectLoginHref(){
  const target=new URL(window.location.href);
  const scope=validStarterScopes(target.searchParams.get("scope"),target.searchParams.get("room")||"Stan").map(([key])=>key);
  const surface=validStarterArea(target.searchParams.get("surface"));
  if(scope.length)target.searchParams.set("scope",scope.join(","));else target.searchParams.delete("scope");
  if(surface)target.searchParams.set("surface",surface);else target.searchParams.delete("surface");
  return "/prijava?role=client&next="+encodeURIComponent("/novi-projekt"+target.search);
 }
 function cleanCityName(value:string){return value.trim().replace(/\s+/g," ").normalize("NFC").slice(0,100);}
 function cityKey(value:string){return cleanCityName(value).toLocaleLowerCase("hr").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/đ/g,"d");}
 function chooseStarterCity(value:string){
  setCity(value);
  const target=new URL(window.location.href);
  const city=cleanCityName(value);
  if(city)target.searchParams.set("city",city);
  else target.searchParams.delete("city");
  window.history.replaceState(window.history.state,"",target.pathname+target.search);
  setLoginHref(projectLoginHref());
 }
 function chooseStarterRoom(room:string){
  setType(room);
  const target=new URL(window.location.href);
  target.searchParams.set("room",room);
  if(room!==type){setStarterScope([]);target.searchParams.delete("scope");}
  window.history.replaceState(window.history.state,"",target.pathname+target.search);
  setLoginHref(projectLoginHref());
 }
 function updateStarterBrief(ids:string[],areaInput:string){
  setStarterScope(ids);setArea(areaInput);
  const target=new URL(window.location.href);
  if(ids.length)target.searchParams.set("scope",ids.join(","));else target.searchParams.delete("scope");
  const checkedArea=validStarterArea(areaInput);
  if(checkedArea)target.searchParams.set("surface",checkedArea);else target.searchParams.delete("surface");
  window.history.replaceState(window.history.state,"",target.pathname+target.search);
  setLoginHref(projectLoginHref());
 }
 const copyCity=cleanCityName(city);
 const calculatorCity=knownCalculatorCity(copyCity);
 const guideCalculatorHref=calculatorCity?"/kalkulator?city="+encodeURIComponent(calculatorCity):"/kalkulator";
 const copyCityLabel=/^\p{L}[\p{L}\p{M} .'’\-]*$/u.test(copyCity)?copyCity:"";
 const copyArea=validStarterArea(area);
 const copyScopes=validStarterScopes(starterScope.join(","),type).map(([,label])=>label);
 const copyRoom=Object.hasOwn(starterScopes,type)?type:"Stan";
 const starterCopyText=[`Vrsta prostora: ${copyRoom}`,copyCityLabel?`Grad: ${copyCityLabel}`:"",copyArea?`Okvirna površina: ${copyArea.replace(".",",")} m²`:"",copyScopes.length?`Planirani radovi: ${copyScopes.join(", ")}`:""].filter(Boolean).join("\n");
 const visibleBriefCopy=briefCopy?.text===starterCopyText?briefCopy:null;
 async function copyStarterBrief(){
  try{
   if(!navigator.clipboard?.writeText)throw Error("Clipboard unavailable");
   await navigator.clipboard.writeText(starterCopyText);
   setBriefCopy({text:starterCopyText,status:"copied"});
  }catch{setBriefCopy({text:starterCopyText,status:"manual"});}
 }
 const preview=templates[type]||templates.Stan;
 const draftEmpty=!draftEdited&&!title&&!city&&!area&&!budget&&!description&&type==="Stan"&&selectedContractors.length===0;
 async function manageDraft(action:"save"|"restore"|"clear"){
  if(!draftOwner||draftBusy||busy)return;
  if(action==="restore"&&!draftEmpty){setDraftStatus("Nacrt možeš učitati samo u prazan obrazac. Trenutačni unos nije promijenjen.");return;}
  const revision=draftRevision.current;
  const previousFocus=document.activeElement;
  function restoreDraftFocus(id:string){
   // Do not steal focus if the user moved elsewhere while session verification ran.
   if(document.activeElement===previousFocus||document.activeElement===document.body)document.getElementById(id)?.focus();
  }
  setDraftBusy(true);
  try{
   const {data,error}=await createClient().auth.getUser();
   if(error||data.user?.id!==draftOwner){setDraftOwner(null);setDraftFound(false);return;}
   const currentParams=new URLSearchParams(window.location.search);
   if(hasProjectHandoff(currentParams)&&!(action==="save"&&currentParams.get("pilot")==="osijek-kupaonica"&&parsePilotBrief(currentParams)))return;
   const key=draftPrefix+draftOwner;
   if(action==="clear"){sessionStorage.removeItem(key);setDraftFound(false);setDraftStatus("Nacrt je uklonjen iz ove kartice.");restoreDraftFocus("project-local-draft-title");return;}
   if(action==="save"){
    const value=JSON.stringify({version:1,owner:draftOwner,expiresAt:Date.now()+draftLifetime,fields:{title,type,city,area,budget,description}});
    if(!readProjectDraft(value,draftOwner,Date.now()))throw Error();
    sessionStorage.setItem(key,value);setDraftFound(true);setDraftStatus("Nacrt je spremljen samo u ovoj kartici.");return;
   }
   if(draftRevision.current!==revision){setDraftStatus("Nacrt nije učitan jer si u međuvremenu izmijenio obrazac.");return;}
   const stored=readProjectDraft(sessionStorage.getItem(key),draftOwner,Date.now());
   if(!stored){sessionStorage.removeItem(key);setDraftFound(false);setDraftStatus("Spremljeni nacrt više nije dostupan.");restoreDraftFocus("project-local-draft-title");return;}
   setTitle(stored.title);setType(stored.type);setCity(stored.city);setArea(stored.area);setBudget(stored.budget);setDescription(stored.description);setDraftEdited(true);setDraftStatus("Nacrt je učitan. Provjeri podatke prije slanja.");restoreDraftFocus("project-title");
  }catch{setDraftStatus("Nacrt nije moguće spremiti ili otvoriti u ovoj kartici.");}
  finally{setDraftBusy(false);}
 }
 useEffect(()=>{let active=true;setLoginHref(projectLoginHref());
  (async()=>{try{const db=createClient();const {data,error}=await db.auth.getSession();
   if(active)setAuthState(error?"error":data.session?"ready":"guest");
   const initialParams=new URLSearchParams(window.location.search);
   if(!error&&data.session&&(!hasProjectHandoff(initialParams)||(initialParams.get("pilot")==="osijek-kupaonica"&&parsePilotBrief(initialParams)))){
    try{
     const {data:verified,error:verifyError}=await db.auth.getUser();const owner=verified.user?.id;
     if(!active||verifyError||!owner)return;
     const key=draftPrefix+owner;
     const raw=sessionStorage.getItem(key);
     const saved=readProjectDraft(raw,owner,Date.now());
     if(raw&&!saved)sessionStorage.removeItem(key);
     setDraftOwner(owner);setDraftFound(Boolean(saved));
    }catch{/* Local draft storage is optional and must not interrupt creating a project. */}
   }
  }catch{if(active)setAuthState("error");}})();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{const params=new URLSearchParams(window.location.search);
  if(requestedTransfer(window.location.search)){
   const pending=readCalculatorTransfer("inquiry");setCalculatorTransfer(pending);
   if(!pending)setCalculatorStatus("Popis više nije dostupan u ovoj kartici.");
  }
  const ideaTitle=(params.get("idea")||"").trim().slice(0,100);const ideaStyle=(params.get("style")||"").trim().slice(0,60);const ideaRoom=params.get("room");
 const optionsRoom=ideaRoom&&Object.hasOwn(starterScopes,ideaRoom)?ideaRoom:"Stan";
 const scope=validStarterScopes(params.get("scope"),optionsRoom);
 setStarterScope(scope.map(([key])=>key));
 const starterArea=validStarterArea(params.get("surface"));
 if(starterArea)setArea(current=>current||starterArea);
 if(ideaTitle){setInspirationTitle(ideaTitle);setTitle("Renovacija: "+ideaTitle);}
 const details=[ideaTitle?"Inspiracija: "+ideaTitle+(ideaStyle?" ("+ideaStyle+")":"")+".":"",scope.length?"Planirani radovi: "+scope.map(([,label])=>label).join(", ")+".":""].filter(Boolean).join("\n");
 if(details)setDescription(current=>current||details);
 if(ideaRoom==="Kuhinja"||ideaRoom==="Kupaonica"||ideaRoom==="Stan"||ideaRoom==="Kuća")setType(ideaRoom);
 const handoffCity=cleanCityName(params.get("city")||"");
 if(handoffCity)setCity(handoffCity);
 const pilot=parsePilotBrief(params);
 if(pilot){setPilotIntent(true);setType("Kupaonica");setCity("Osijek");setTitle("Adaptacija kupaonice u Osijeku");setArea(pilot.area);const base=formatPilotBrief(pilot);setDescription(base);if(params.has("opis"))setPilotTransfer({text:readPilotDescription(params.get("opis")),base});}
 const id=params.get("contractor");const ids=[...new Set((params.get("contractors")||"").split(",").map(value=>value.trim().toLowerCase()).filter(Boolean))];if(id){setTargetContractor(id);setSelectedContractors([id]);}else if(ids.length){setSelectedContractors(ids.slice(0,10));}},[]);
 useEffect(()=>{let active=true;const id=new URLSearchParams(window.location.search).get("contractor");(async()=>{try{const db=createClient();const {data,error}=await db.from("contractor_profiles").select("user_id,company_name,service_areas,services").limit(200);if(error)throw error;if(!active)return;setContractors(data||[]);setContractorListState("ready");if(id){const chosen=(data||[]).find(x=>x.user_id===id);if(chosen?.company_name)setTargetName(chosen.company_name);else{setSelectedContractors(current=>current.filter(value=>value!==id));setMessage("Odabrani izvođač više nije dostupan. Možeš nastaviti bez izravnog odabira.");}}}catch{if(active)setContractorListState("error");}})();return()=>{active=false;}},[contractorListAttempt]);
 function addCalculatorDescription(){
  if(!calculatorTransfer||calculatorApplied||busy||authState!=="ready")return;
  const fresh=readCalculatorTransfer("inquiry");
  if(!fresh||fresh.id!==calculatorTransfer.id){setCalculatorTransfer(null);setCalculatorStatus("Popis više nije dostupan u ovoj kartici.");return;}
  const next=appendInquiryTransfer(description,fresh.draft);
  if(next===null){setCalculatorStatus("Popis i postojeći opis prelaze 3.000 znakova. Skrati opis pa pokušaj ponovno.");return;}
  draftRevision.current++;setDraftEdited(true);setDescription(next);setCalculatorApplied(true);
  setCalculatorStatus("Popis je dodan u opis. Možeš ga urediti prije objave. Upit još nije poslan.");
 }
 async function submit(e:React.FormEvent){
  draftRevision.current++;
  e.preventDefault();setBusy(true);setMessage("");
  const showFieldError=(id:string,message:string)=>{setMessage(message);document.getElementById(id)?.focus();};
  try{
   const cleanTitle=title.trim(),typedCity=cleanCityName(city),cleanDescription=description.trim();
   const cleanCity=contractors.flatMap(c=>c.service_areas||[]).find(name=>cityKey(name)===cityKey(typedCity))?.trim()||typedCity;
   const areaValue=parseProjectArea(area),parsedBudget=parseProjectBudget(budget);
   if(cleanTitle.length<3||cleanTitle.length>120)return showFieldError("project-title","Naziv projekta mora imati 3–120 znakova.");
   if(!cleanCity||cleanCity.length>100)return showFieldError("project-city","Unesi valjan grad (najviše 100 znakova).");
   if(areaValue===null)return showFieldError("project-area","Unesi površinu od 1 do 100.000 m², s najviše dvije decimale (npr. 18,25).");
   if(parsedBudget.kind==="invalid")return showFieldError("project-budget","Unesi budžet od 0 do 100.000.000 €, bez odvajanja tisućica (npr. 4500,50).");
   const budgetValue=parsedBudget.kind==="amount"?parsedBudget.amount:null;
   if(cleanDescription.length>3000)return showFieldError("project-description","Opis može imati najviše 3.000 znakova.");
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){setMessage("Prijava je istekla. Prijavi se ponovno prije slanja upita.");return;}
   let projectId:string;
   if(selectedContractors.length){
    const {data,error}=await db.rpc("create_contractor_inquiry",{p_contractor_ids:selectedContractors,p_title:cleanTitle,p_property_type:type,p_city:cleanCity,p_area_m2:areaValue,p_budget_eur:budgetValue,p_description:cleanDescription||null});
    if(error)throw error;projectId=data as string;
   }else{
    const {data,error}=await db.from("projects").insert({client_id:user.id,title:cleanTitle,property_type:type,city:cleanCity,area_m2:areaValue,budget_eur:budgetValue,description:cleanDescription||null,status:"open"}).select("id").single();
    if(error)throw error;projectId=data.id;
   }
   if(projectId){if(calculatorApplied&&calculatorTransfer)clearCalculatorTransfer("inquiry",calculatorTransfer.id);try{sessionStorage.removeItem(draftPrefix+user.id);setDraftFound(false);}catch{/* Project has already been created. */}}
   const start=new Date();const rows=preview.map(item=>({project_id:projectId,created_by:user.id,phase:item.phase,title:item.title,weight:item.weight,planned_start:addDays(start,item.days),planned_end:addDays(start,item.days+item.duration),estimated_cost_eur:0}));
   const {error:taskError}=await db.from("project_tasks").insert(rows);
   if(taskError){location.href="/projekt/"+projectId+"?plan=greska";return;}
   location.href="/projekt/"+projectId;
  }catch(e){setMessage(e instanceof Error?e.message:"Greška pri kreiranju projekta.");}
  finally{setBusy(false);}
 }
 const visibleContractors=contractors.filter(c=>!city.trim()||c.service_areas?.some(a=>cityKey(a)===cityKey(city)));
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/dashboard">← Moje renovacije</Link></nav><header className="pagehead">{pilotIntent&&<p className="notice">Prenesen je opis iz pilota: <strong>Kupaonica u Osijeku</strong>. Provjeri podatke prije slanja.</p>}{inspirationTitle&&<p className="notice">Odabrana inspiracija: <strong>{inspirationTitle}</strong></p>}{selectedContractors.length>0&&<div className="notice" role="status">Upit šalješ na {selectedContractors.length} odabranih izvođača. Svaki će dobiti obavijest i moći poslati svoju ponudu.</div>}<div className="eyebrow">Pokreni projekt</div><h1>Što želiš renovirati?</h1><p className="muted">Odaberi želiš li radove voditi samo za sebe ili tražiti ponude izvođača.</p></header>{!calculatorTransfer&&(pilotIntent||selectedContractors.length>0)?<section className="panel" aria-labelledby="direct-inquiry-title" style={{marginBottom:16,borderLeft:"4px solid #34764d"}}>
   <h2 id="direct-inquiry-title" style={{marginTop:0}}>Nastavi s pripremom upita</h2>
   <p className="muted">Provjeri prenesene podatke i primatelje prije objave. Otvaranje obrasca ili prijava ne šalju upit.</p>
   <a className="btn light" href="#upit-izvodacima" style={{minHeight:44}}>Pregledaj upit</a>
  </section>:!calculatorTransfer&&<section className="panel" aria-labelledby="project-choice-title" style={{marginBottom:16,borderLeft:"4px solid #34764d"}}>
   <h2 id="project-choice-title" style={{marginTop:0}}>Što je moj sljedeći korak?</h2>
   <ul style={{listStyle:"none",padding:0,margin:0,display:"grid",gap:6}}>
    <li><Link href={guideCalculatorHref} style={{minHeight:44,display:"inline-flex",alignItems:"center",fontWeight:700}}>Tek planiram → Izračunaj okvirni trošak</Link></li>
    <li><Link href="/pretplata?audience=client#primjer-usporedbe" style={{minHeight:44,display:"inline-flex",alignItems:"center",fontWeight:700}}>Već imam ponudu → Vidi primjer usporedbe</Link><p className="muted" style={{margin:"0 0 4px"}}>Besplatan izmišljeni primjer. Ne učitavaš niti analiziraš svoju ponudu.</p></li>
    <li><span className="muted" style={{marginRight:8}}>Radim sam:</span><Link href={copyArea?"/moji-planovi?surface="+encodeURIComponent(copyArea):"/moji-planovi"} style={{minHeight:44,display:"inline-flex",alignItems:"center",fontWeight:700}}>Započni privatni projekt</Link><p className="muted" style={{margin:0}}>Privatni plan ne objavljuje projekt i ništa ne šalje izvođačima.</p></li>
   </ul>
   <details style={{marginTop:8}}>
    <summary style={{minHeight:44,padding:"10px 0",fontWeight:700,cursor:"pointer"}}>Radovi su pri kraju: što provjeriti?</summary>
    <ol style={{paddingLeft:"1.25rem",margin:"0 0 8px",display:"grid",gap:6}}>
     <li>Usporedi izvedeno s dogovorenim opsegom radova.</li>
     <li>Zapiši što je ostalo otvoreno i dogovorite tko to rješava i do kada.</li>
     <li>S izvođačem prođi vidljive završne detalje i zamoli ga da pokaže osnovnu uporabu opreme.</li>
     <li>Pitaj koja dokumentacija, upute za uporabu i jamstva vrijede za izvedene radove i ugrađenu opremu.</li>
    </ol>
   </details>
   <a className="btn light" href="#upit-izvodacima" style={{minHeight:44,marginTop:12}}>Pripremi upit izvođačima</a>
  </section>}
  {calculatorTransfer&&!calculatorApplied&&<CalculatorTransferReview transfer={calculatorTransfer} title="Pregled radova za upit" description={authState==="guest"?"Popis ostaje u ovoj kartici. Nakon prijave možeš ga dodati u opis. Ništa se ne šalje izvođačima.":"Radove i količine možeš dodati u postojeći opis. Uredi ih prije objave. Cijene se ne prenose."}>
   {authState==="ready"&&<button type="button" disabled={busy} onClick={addCalculatorDescription}>Dodaj radove u opis upita</button>}
  </CalculatorTransferReview>}
  {calculatorStatus&&<p className="notice" role="status">{calculatorStatus}{!calculatorTransfer&&<> <Link href="/kalkulator">Otvori kalkulator</Link></>}</p>}
  <div className="panel" id="upit-izvodacima" tabIndex={-1} aria-label="Obrazac za upit izvođačima" style={{scrollMarginTop:16}}>{authState==="checking"?<p role="status">Provjeravam prijavu…</p>:authState==="guest"?<section className="project-start" aria-labelledby="project-start-title">
   <div className="project-start-main">
    <span className="start-kicker">TVOJ PROJEKT · PRVI KORAK</span>
    <h2 id="project-start-title">Od prve ideje<br/>do konkretnog plana.</h2>
    <p>{inspirationTitle?"Ponesi odabranu ideju u projekt i prilagodi je svom prostoru.":"Opiši prostor, pripremi okvirni plan i odluči kome želiš poslati upit."}</p>
    {!pilotIntent&&<div className="start-city"><label htmlFor="starter-city">U kojem je gradu projekt?</label><input id="starter-city" type="text" autoComplete="address-level2" placeholder="Npr. Osijek" maxLength={100} value={city} onChange={e=>chooseStarterCity(e.target.value)}/></div>}
    {!pilotIntent&&<fieldset className="start-rooms"><legend>Što renoviraš?</legend><div>{["Kupaonica","Kuhinja","Stan","Kuća"].map(room=><button type="button" key={room} aria-pressed={type===room} onClick={()=>chooseStarterRoom(room)}>{room}</button>)}</div></fieldset>}
    {!pilotIntent&&<details className="starter-brief" open={starterScope.length>0||!!area||undefined}><summary>Opseg radova <span>(neobavezno)</span></summary>
     <fieldset className="start-rooms"><legend>Odaberi do tri stavke</legend><div>{(starterScopes[type]||starterScopes.Stan).map(([id,label])=><button type="button" key={id} aria-pressed={starterScope.includes(id)} disabled={!starterScope.includes(id)&&starterScope.length>=3} onClick={()=>updateStarterBrief(starterScope.includes(id)?starterScope.filter(x=>x!==id):[...starterScope,id],area)}>{label}</button>)}</div></fieldset>
     <div className="start-city"><label htmlFor="starter-brief-area">Okvirna površina (m²)</label><input id="starter-brief-area" inputMode="decimal" maxLength={7} placeholder="Npr. 18" value={area} onChange={e=>updateStarterBrief(starterScope,e.target.value)} aria-invalid={area&&!validStarterArea(area)?true:undefined} aria-describedby="starter-area-help"/><small id="starter-area-help">{area&&!validStarterArea(area)?"Za ovaj korak upiši od 1 do 1000 m² ili ostavi prazno.":"Možeš je unijeti i kasnije."}</small></div>
    </details>}
    <Link className="btn lime start-primary" href={loginHref}>Prijavi se ili izradi račun <span aria-hidden="true">↗</span></Link>
    <small>Vratit ćeš se na ovaj korak s već odabranim podacima.</small>
    <Link className="start-existing-login" href={loginHref+"&mode=login"}>Već imaš račun? Prijavi se</Link>
    {!pilotIntent&&(copyCityLabel||copyArea||copyScopes.length>0)&&<div className="starter-copy">
     <button type="button" className="light" onClick={()=>void copyStarterBrief()}>Kopiraj kratki opis</button>
     <small>Tekst kopiraš na svoj uređaj. RENOVA ga ne šalje niti dodatno sprema.</small>
     <div role="status">{visibleBriefCopy?.status==="copied"?"Kratki opis je kopiran.":visibleBriefCopy?.status==="manual"?"Automatsko kopiranje nije uspjelo. Označi i kopiraj tekst ispod.":""}</div>
     {visibleBriefCopy?.status==="manual"&&<label>Kratki opis za ručno kopiranje<textarea readOnly rows={4} value={starterCopyText} onFocus={e=>e.currentTarget.select()}/></label>}
    </div>}
   </div>
   <div className="project-start-steps">
    <h3>Što slijedi?</h3>
    <ol>
     <li><span aria-hidden="true">01</span><div><strong>Opiši prostor</strong><p>Upiši grad pa odaberi vrstu prostora i opseg radova.</p></div></li>
     <li><span aria-hidden="true">02</span><div><strong>Složi okvirni plan</strong><p>Dobit ćeš prijedlog faza za svoj projekt.</p></div></li>
     <li><span aria-hidden="true">03</span><div><strong>Pošalji upit kad si spreman</strong><p>Odabir izvođača nije obavezan pri izradi projekta.</p></div></li>
    </ol>
   </div>
   <style jsx>{`
    .project-start{display:grid;grid-template-columns:1.13fr 1fr;gap:clamp(18px,4vw,36px);align-items:stretch}
    .project-start-main{border-radius:20px;padding:clamp(18px,4vw,40px);background:#173d2e;color:#fff;min-width:0}
    .start-kicker{display:block;color:#dbf78b;font-size:.7rem;letter-spacing:.13em;font-weight:800;line-height:1.5}
    .project-start-main h2{color:#fff;font-size:clamp(1.7rem,3.8vw,3rem);line-height:1.06;letter-spacing:-.04em;margin:.55em 0 .45em}
    .project-start-main p{color:#e1ede5;max-width:39ch;line-height:1.55;margin:0 0 1.25em}
    .project-start-main small{display:block;color:#e1ede5;margin-top:12px;line-height:1.5}
    .start-city{display:grid;gap:6px;margin:0 0 16px}.start-city label{font-weight:700;font-size:.85rem}.start-city input{width:100%;min-height:44px;background:white;color:#173d2e;border:1px solid #799685;border-radius:12px;padding:8px 12px;font-size:16px}.start-city input:focus-visible{outline:2px solid #dbf78b;outline-offset:2px}
    .starter-copy{margin-top:14px;padding-top:12px;border-top:1px solid #799685}.starter-copy button{min-height:44px}.starter-copy small{margin-top:8px}.starter-copy [role=status]:not(:empty){margin-top:8px;font-size:.875rem}.starter-copy label{display:grid;gap:6px;margin-top:8px;font-size:.875rem}.starter-copy textarea{width:100%;border-radius:8px;padding:8px;font-size:16px}
    .starter-brief{margin:0 0 16px;padding:0 10px;border:1px solid #799685;border-radius:12px}.starter-brief summary{padding:10px 0;min-height:44px;cursor:pointer;font-size:.85rem;font-weight:700}.starter-brief summary span{font-weight:400}.starter-brief button:disabled{opacity:.55}.starter-brief .start-city small{margin-top:0}
    .start-rooms{border:0;padding:0;margin:0 0 16px;min-width:0}
    .start-rooms legend{padding:0 0 6px;font-weight:700;font-size:.85rem}
    .start-rooms>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    .start-rooms button{min-height:44px;background:#24513d;border:1px solid #799685;border-radius:12px;box-shadow:none;padding:6px;color:#fff;white-space:normal;overflow-wrap:anywhere}
    .start-rooms button[aria-pressed=true]{background:#e2efd9;color:#173d2e;border-color:#e2efd9}
    .start-rooms button:focus-visible{outline:2px solid #dbf78b;outline-offset:2px}
    .project-start-main :global(.start-existing-login){display:inline-flex;align-items:center;min-height:44px;text-decoration:underline;text-underline-offset:3px;color:#e1ede5;font-size:.875rem}
    .project-start-main :global(.start-primary){display:inline-flex;justify-content:center;align-items:center;gap:10px;min-height:48px;white-space:normal;text-align:center;max-width:100%;background:#dbf78b;color:#173d2e}
    .project-start-steps{padding:clamp(12px,3vw,26px);background:#f4f7f1;border-radius:20px;min-width:0}
    .project-start-steps h3{margin:0 0 12px;color:#173d2e;font-size:1.15rem}
    .project-start-steps ol{list-style:none;padding:0;margin:0;display:grid;gap:8px}
    .project-start-steps li{display:grid;grid-template-columns:34px minmax(0,1fr);gap:10px;padding:10px;border-radius:12px;background:#fff}
    .project-start-steps li>span{display:grid;place-items:center;align-self:start;min-height:34px;border-radius:9px;background:#e6f0dc;color:#264e3a;font-size:.75rem;font-weight:800}
    .project-start-steps li strong{color:#173d2e;display:block;margin:0 0 4px}
    .project-start-steps li p{color:#516457;margin:0;line-height:1.4;font-size:.88rem}
    @media(max-width:720px){.project-start{grid-template-columns:minmax(0,1fr);gap:12px}.project-start-main :global(.start-primary){width:100%}}
   `}</style>
  </section>:authState==="error"?<><p role="alert">Ne mogu provjeriti prijavu. Pokušaj ponovno.</p><button type="button" className="light" onClick={()=>window.location.reload()}>Pokušaj ponovno</button></>:<form className="form" onChange={()=>{draftRevision.current++;setDraftEdited(true);}} onSubmit={submit}>
   {draftOwner&&<section id="nacrt-upita" aria-labelledby="project-local-draft-title" className="panel" style={{padding:14,scrollMarginTop:16}}>
    <h2 id="project-local-draft-title" tabIndex={-1} style={{margin:"0 0 6px",fontSize:18}}>Nacrt u ovoj kartici</h2>
    <p className="muted" style={{margin:"0 0 10px"}}>Spremi unesena polja na najviše 12 sati, samo u ovoj kartici. Ne spremaj osjetljive podatke. Odabir izvođača ne sprema se.</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
     <button type="button" className="light" disabled={draftBusy||busy||draftEmpty} onClick={()=>void manageDraft("save")}>{draftFound?"Zamijeni spremljeni nacrt":"Spremi nacrt"}</button>
     {draftFound&&!pilotIntent&&<><button type="button" className="light" disabled={draftBusy||busy||!draftEmpty} onClick={()=>void manageDraft("restore")}>Učitaj nacrt</button><button type="button" className="light" disabled={draftBusy||busy} onClick={()=>void manageDraft("clear")}>Ukloni nacrt</button></>}
    </div>
    {draftFound&&!draftEmpty&&<p className="muted" style={{margin:"6px 0 0"}}>Učitavanje je moguće samo u praznom obrascu.</p>}
    {draftStatus&&<p role="status" style={{margin:"6px 0 0"}}>{draftStatus}</p>}
   </section>}<div className="field"><label htmlFor="project-title">Naziv projekta</label><input id="project-title" required minLength={3} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></div><div className="grid2"><div className="field"><label htmlFor="project-type">Vrsta prostora</label><select id="project-type" value={type} onChange={e=>setType(e.target.value)}><option>Stan</option><option>Kuća</option><option>Kupaonica</option><option>Kuhinja</option></select></div><div className="field"><label htmlFor="project-city">Grad</label><input id="project-city" autoComplete="address-level2" required maxLength={100} value={city} onChange={e=>setCity(e.target.value)}/></div></div><div className="grid2"><div className="field"><label htmlFor="project-area">Površina m²</label><input id="project-area" inputMode="decimal" maxLength={10} required value={area} onChange={e=>setArea(e.target.value)} aria-invalid={area&&parseProjectArea(area)===null?true:undefined} aria-describedby="project-area-format" placeholder="Npr. 18,25"/><small id="project-area-format" className="muted">Do dvije decimale. Možeš upisati zarez ili točku.</small></div><div className="field"><label htmlFor="project-budget">Budžet €</label><input id="project-budget" inputMode="decimal" maxLength={12} value={budget} onChange={e=>setBudget(e.target.value)} aria-invalid={parseProjectBudget(budget).kind==="invalid"?true:undefined} aria-describedby="project-budget-format" placeholder="Npr. 4500,50"/><small id="project-budget-format" className="muted">Neobavezno. Upiši iznos bez odvajanja tisućica.</small></div></div><section className="panel"><h3>Odaberi izvođače (neobavezno)</h3><p className="muted">Možeš poslati isti projekt do 10 izvođača i usporediti njihove ponude. Bez odabranih primatelja ne šaljemo izravni upit. Projekt možeš zasebno objaviti kao otvoren.</p>{selectedContractors.length>0&&<div aria-labelledby="selected-inquiry-recipients" style={{margin:"12px 0 18px"}}>
 <h4 id="selected-inquiry-recipients" style={{margin:"0 0 6px"}}>Odabrani primatelji upita</h4>
 <p className="muted" style={{margin:"0 0 10px"}}>Promjena grada ne šalje upit i ne uklanja odabrane primatelje. Provjeri popis prije slanja.</p>
 <ul className="list" style={{padding:0,margin:0,listStyle:"none"}}>{selectedContractors.map((id,index)=>{
  const contractor=contractors.find(candidate=>candidate.user_id===id);
  const name=contractor?.company_name||"Odabrani profil "+(index+1);
  const outsideCity=Boolean(city.trim()&&contractor&&!contractor.service_areas?.some(area=>cityKey(area)===cityKey(city)));
  return <li className="item" key={id} style={{padding:12}}>
   <div><strong>{name}</strong>{outsideCity&&<small className="muted" style={{display:"block"}}>Ne prikazuje se u popisu za trenutačni grad.</small>}</div>
   <button type="button" className="light" aria-label={"Ukloni primatelja: "+name} onClick={()=>setSelectedContractors(current=>current.filter(value=>value!==id))}>Ukloni</button>
  </li>;
 })}</ul>
 </div>}{contractorListState==="loading"?<p className="muted" role="status">Učitavamo popis izvođača…</p>:contractorListState==="error"?<div className="notice"><p role="status">Popis izvođača trenutačno nije dostupan. Možeš nastaviti uređivati upit ili ga spremiti kao nacrt.</p><button type="button" className="light" onClick={()=>{setContractorListState("loading");setContractorListAttempt(value=>value+1);}}>Ponovno učitaj izvođače</button></div>:visibleContractors.length===0?<div className="notice" role="status"><strong>{city.trim()?"Na Renovi još nema profila izvođača za ovaj grad.":"Na Renovi još nema dostupnih profila izvođača."}</strong><p style={{margin:"6px 0 0"}}>{draftOwner?<>Ne moraš objaviti upit da zadržiš unesene podatke. <a href="#nacrt-upita">Idi na spremanje nacrta</a></>:<>Ako još nisi spreman za objavu, možeš <Link href="/moji-planovi">započeti privatni projekt</Link> bez slanja.</>}</p></div>:<CompactDetails label={`Dostupni izvođači za odabir (${visibleContractors.length})`} initiallyOpen={visibleContractors.length<=4}><div className="list">{visibleContractors.map(c=><label key={c.user_id} className="item" style={{display:"flex",gap:10,alignItems:"center"}}><input type="checkbox" checked={selectedContractors.includes(c.user_id)} disabled={!selectedContractors.includes(c.user_id)&&selectedContractors.length>=10} onChange={e=>setSelectedContractors(current=>e.target.checked?[...current,c.user_id]:current.filter(id=>id!==c.user_id))}/><span><strong>{c.company_name}</strong><small className="muted" style={{display:"block"}}>{(c.services||[]).slice(0,4).join(" · ")} · {(c.service_areas||[]).slice(0,4).join(", ")}</small></span></label>)}</div></CompactDetails>}{selectedContractors.length>0&&<small className="muted">{selectedContractors.length}/10 odabranih</small>}</section><div className="field"><label htmlFor="project-description">Opis radova</label><textarea id="project-description" maxLength={3000} value={description} onChange={e=>setDescription(e.target.value)}/></div>{pilotTransfer&&<div className="notice">
 {pilotTransfer.text?<><p>Pripremljeni opis iz pilota spreman je za dodavanje. Tvoj ručno uneseni opis ostaje sačuvan.</p><button className="btn light" type="button" onClick={()=>{
 const text=pilotTransfer.text;
 if(!text)return;
 const added=description===pilotTransfer.base||!description.trim()?text:description.trimEnd()+"\n\n"+text;
 if(added.length>3000){setPilotTransferStatus("Skrati trenutni opis prije dodavanja označenih radova (ukupno najviše 3000 znakova).");return;}
 draftRevision.current++;setDraftEdited(true);setDescription(added);setPilotTransfer(null);setPilotTransferStatus("Pripremljeni opis dodan je u projekt. Provjeri prije slanja.");
 }}>Dodaj pripremljeni opis</button></>:<p>Pripremljeni opis više nije dostupan u ovom tabu. Vrati se u pilot, ponovno pripremi prijenos ili kopiraj opis ručno.</p>}
 </div>}{pilotTransferStatus&&<p role="status">{pilotTransferStatus}</p>}<BriefQuestions room={type} description={description} onChange={value=>{draftRevision.current++;setDraftEdited(true);setDescription(value);}}/><CompactDetails label={`Predloženi plan · ${preview.length} zadataka`}><p className="muted">Planirani rokovi računaju se od danas i služe kao početni raspored, ne kao ugovoreni rokovi izvođača.</p><div className="list">{preview.map((item,index)=><div className="item" key={item.title}><div><strong>{index+1}. {item.title}</strong><p className="muted">{item.phase} · {item.days}.–{item.days+item.duration}. dan</p></div><span className="pill">Trošak još nije procijenjen</span></div>)}</div><p className="muted">Trošak nije unaprijed izmišljen. Za izračun koristi kalkulator s objavljenim cijenama ili dodaj ponudu izvođača.</p><Link className="btn light" href={guideCalculatorHref} target="_blank" rel="noopener">Otvori kalkulator cijena (nova kartica)</Link><p className="muted">Upit ostaje otvoren u ovoj kartici.</p></CompactDetails><p className="muted" id="project-submit-summary">{selectedContractors.length?"Objavit ćeš projekt i poslati izravni upit odabranim primateljima.":"Objavit ćeš otvoren projekt. Nijedan izvođač neće dobiti izravni upit."}</p><button type="submit" aria-describedby="project-submit-summary" disabled={busy}>{busy?"Kreiram plan…":selectedContractors.length?"Pošalji upit i objavi projekt":"Objavi projekt i izradi plan"}</button>{message&&<div className="notice error" role="alert" aria-live="assertive">{message}{message.startsWith("Prijava je istekla.")&&<> <Link href={loginHref}>Prijavi se ponovno</Link></>}</div>}</form>}</div></div></main>;
}