"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

const splitList=(value:string)=>value.split(",").map(x=>x.trim()).filter(Boolean);
const signupText=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
const signupList=(value:unknown,maxItems:number,maxLength:number)=>Array.isArray(value)?value.map(item=>signupText(item,maxLength)).filter(Boolean).slice(0,maxItems):[];
function publicMediaUrl(path:string){return createClient().storage.from("contractor-media").getPublicUrl(path).data.publicUrl;}
function normalizeWebsite(value:string):string|null{
 const trimmed=value.trim();if(!trimmed)return null;
 let parsed:URL;try{parsed=new URL(trimmed);}catch{throw new Error("Unesi valjanu web adresu, npr. https://primjer.hr.");}
 if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)throw new Error("Web adresa mora počinjati s http:// ili https:// i ne smije sadržavati korisničke podatke.");
 return parsed.toString();
}
const contractorFieldIds=["contractor-company","contractor-services","contractor-city"] as const;
function contractorFieldFromHash(hash:string){
 return contractorFieldIds.find(id=>hash==="#"+id)??null;
}
export default function IzvodacProfil(){
 const [company,setCompany]=useState("");const [description,setDescription]=useState("");const [logoFile,setLogoFile]=useState<File|null>(null);const [galleryFiles,setGalleryFiles]=useState<File[]>([]);const [logoPath,setLogoPath]=useState<string|null>(null);const [portfolioPaths,setPortfolioPaths]=useState<string[]>([]);const [removedPortfolioPaths,setRemovedPortfolioPaths]=useState<string[]>([]);const [services,setServices]=useState("");const [areas,setAreas]=useState("");const [website,setWebsite]=useState("");const [phone,setPhone]=useState("");const [city,setCity]=useState("");const [message,setMessage]=useState("");const [emailConfirmed,setEmailConfirmed]=useState(false);const [loadState,setLoadState]=useState<"loading"|"ready"|"error">("loading");const [profileUrl,setProfileUrl]=useState<string|null>(null);const [savedBasics,setSavedBasics]=useState(false);const [saving,setSaving]=useState(false);const [quickSaveFeedback,setQuickSaveFeedback]=useState(false);
 useEffect(()=>{setEmailConfirmed(new URLSearchParams(window.location.search).get("potvrda")==="uspjeh");(async()=>{try{const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user){location.replace("/prijava?mode=login&role=contractor&next=%2Fizvodac-profil");return;}const [{data:p,error:pe},{data:cp,error:ce}]=await Promise.all([db.from("profiles").select("role,phone,city").eq("id",user.id).single(),db.from("contractor_profiles").select("*").eq("user_id",user.id).maybeSingle()]);if(pe)throw pe;if(ce)throw ce;if(p.role!=="contractor"){location.href="/dashboard";return;}const signup:Record<string,unknown>=!cp&&user.user_metadata?.role==="contractor"?user.user_metadata:{};const primaryCity=p.city||cp?.service_areas?.[0]||signupText(signup.city,100);setPhone(p.phone||signupText(signup.phone,40));setCity(primaryCity);setCompany(cp?.company_name??signupText(signup.company_name,120));setDescription(cp?.description||"");setServices((cp?.services??signupList(signup.services,20,80)).join(", "));setAreas((cp?.service_areas??signupList(signup.service_areas,29,100)).filter((value:string)=>value.trim().toLocaleLowerCase("hr-HR")!==primaryCity.trim().toLocaleLowerCase("hr-HR")).join(", "));setWebsite(cp?.website||"");setLogoPath(cp?.logo_path||null);setPortfolioPaths(cp?.portfolio_paths||[]);setSavedBasics(Boolean(cp?.company_name?.trim().length>=2&&cp?.service_areas?.some((area:string)=>area.trim())&&cp?.services?.some((service:string)=>service.trim())));setProfileUrl(cp?"/izvodac/"+encodeURIComponent(user.id):null);setLoadState("ready");}catch{setLoadState("error");}})();},[]);
 useEffect(()=>{
  if(loadState!=="ready")return;
  const target=contractorFieldFromHash(window.location.hash);
  if(!target)return;
  const field=document.getElementById(target);
  if(field instanceof HTMLInputElement){field.focus({preventScroll:true});field.scrollIntoView({block:"center"});}
 },[loadState]);
 async function save(e:React.FormEvent){
  e.preventDefault();if(loadState!=="ready"||saving)return;setQuickSaveFeedback((e.nativeEvent as SubmitEvent).submitter?.id==="contractor-first-save");setSaving(true);setMessage("");
  const uploadedPaths:string[]=[];let cleanupWarning="";
  try{
   const db=createClient();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Prijava je istekla.");
   const primaryCity=city.trim();if(!primaryCity||primaryCity.length>100)throw new Error("Unesi svoj matični grad (najviše 100 znakova).");
   const cleanCompany=company.trim();if(cleanCompany.length<2||cleanCompany.length>120)throw new Error("Naziv tvrtke mora imati između 2 i 120 znakova.");
   if(phone.trim().length>40)throw new Error("Broj telefona može imati najviše 40 znakova.");
   if(website.trim().length>255)throw new Error("Web adresa može imati najviše 255 znakova.");
   const serviceList=splitList(services);if(serviceList.length>20)throw new Error("Unesi najviše 20 usluga.");if(!serviceList.length)throw new Error("Unesi barem jednu uslugu.");if(serviceList.some(value=>value.length>80))throw new Error("Naziv pojedine usluge može imati najviše 80 znakova.");
   const enteredAreas=splitList(areas);
   const areaMap=new Map<string,string>();
   [primaryCity,...enteredAreas].forEach(value=>{const clean=value.trim();const key=clean.toLocaleLowerCase("hr-HR");if(clean&&!areaMap.has(key))areaMap.set(key,clean);});
   const areaList=Array.from(areaMap.values());
   if(areaList.length>30)throw new Error("Možeš navesti najviše 30 gradova/područja rada.");
   const safeWebsite=normalizeWebsite(website);
   const allowedTypes=["image/jpeg","image/png","image/webp"];
   if(logoFile&&(!allowedTypes.includes(logoFile.type)||logoFile.size>5*1024*1024))throw new Error("Logotip mora biti JPG, PNG ili WEBP i manji od 5 MB.");
   if(galleryFiles.some(file=>!allowedTypes.includes(file.type)||file.size>5*1024*1024))throw new Error("Svaka fotografija mora biti JPG, PNG ili WEBP i manja od 5 MB.");
   if(portfolioPaths.filter(path=>!removedPortfolioPaths.includes(path)).length+galleryFiles.length>12)throw new Error("Galerija može imati najviše 12 fotografija. Ukloni postojeće fotografije prije dodavanja novih.");
   const upload=async(file:File,kind:string)=>{const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";const path=user.id+"/"+kind+"/"+crypto.randomUUID()+"."+ext;const {error}=await db.storage.from("contractor-media").upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;uploadedPaths.push(path);return path;};
   let nextLogo=logoPath;let nextPortfolio=portfolioPaths.filter(path=>!removedPortfolioPaths.includes(path));
   if(logoFile)nextLogo=await upload(logoFile,"logo");
   for(const file of galleryFiles)nextPortfolio.push(await upload(file,"portfolio"));
   const {error:profileError}=await db.from("profiles").update({phone:phone.trim()||null,city:primaryCity}).eq("id",user.id);if(profileError)throw profileError;
   const {error}=await db.from("contractor_profiles").upsert({user_id:user.id,company_name:cleanCompany,description:description.trim()||null,services:serviceList,service_areas:areaList,website:safeWebsite,logo_path:nextLogo,portfolio_paths:nextPortfolio},{onConflict:"user_id"});if(error)throw error;
   if(logoFile&&logoPath){const {error:removeError}=await db.storage.from("contractor-media").remove([logoPath]);if(removeError)cleanupWarning="Profil je spremljen, ali stari logotip nije automatski uklonjen. Pokušaj ponovno kasnije.";}
   if(removedPortfolioPaths.length){const {error:removeError}=await db.storage.from("contractor-media").remove(removedPortfolioPaths);if(removeError)cleanupWarning=cleanupWarning||"Profil je spremljen, ali dio uklonjenih fotografija nije obrisan iz pohrane."; }
   setSavedBasics(true);setProfileUrl("/izvodac/"+encodeURIComponent(user.id));setLogoPath(nextLogo);setPortfolioPaths(nextPortfolio);setRemovedPortfolioPaths([]);setLogoFile(null);setGalleryFiles([]);
   setAreas(areaList.slice(1).join(", "));setMessage(cleanupWarning||(uploadedPaths.length?"Profil izvođača i fotografije uspješno su spremljeni.":"Profil izvođača uspješno je spremljen."));
  }catch(e){
   const db=createClient();
   if(uploadedPaths.length){const {error:cleanupError}=await db.storage.from("contractor-media").remove(uploadedPaths);if(cleanupError)setMessage("Spremanje nije uspjelo, a privremene fotografije nisu automatski uklonjene. "+(e instanceof Error?e.message:"Pokušaj ponovno."));else setMessage(e instanceof Error?e.message:"Ne mogu spremiti profil.");}
   else setMessage(e instanceof Error?e.message:"Ne mogu spremiti profil.");
  }
  finally{setSaving(false);}
 }
 const savedPortfolioCount=portfolioPaths.length-removedPortfolioPaths.length;
 const onboardingItems=[
  {number:"01",title:"Osnovni podaci",description:"Naziv obrta, matični grad i usluge pomažu klijentima da te pronađu.",status:savedBasics?"Spremljeno":"Za dopuniti",done:savedBasics,href:!company.trim()?"#contractor-company":!splitList(services).length?"#contractor-services":!city.trim()?"#contractor-city":"#contractor-company",action:"Uredi podatke",external:false},
  {number:"02",title:"Galerija radova",description:"Pokaži završene projekte. Dodaj do 12 fotografija svojih radova.",status:portfolioPaths.length>0?portfolioPaths.length+" / 12 spremljeno":"Nema fotografija",done:portfolioPaths.length>0,href:portfolioPaths.length>0?"#contractor-existing-photos":"#contractor-gallery",action:portfolioPaths.length>0?"Uredi galeriju":"Dodaj fotografije",external:false},
  {number:"03",title:"Javni prikaz",description:"Pogledaj zadnju spremljenu verziju profila očima klijenta.",status:profileUrl?"Dostupan":"Još nije dostupan",done:Boolean(profileUrl),href:profileUrl??"#contractor-first-save",action:profileUrl?"Pogledaj javni profil":"Spremi prvi profil",external:Boolean(profileUrl)},
 ];
 return <main className="page"><div className="wrap"><nav className="nav"><Link className="logo" href="/"><img src="/renova-mark.svg" alt="" width="25" height="25" style={{verticalAlign:"-5px",marginRight:7}}/>RENOVA<span>.</span></Link><Link href="/dashboard">← Moja nadzorna ploča</Link></nav><header className="pagehead"><div className="eyebrow">Predstavi svoj posao</div><h1>Profil izvođača</h1><p className="muted">Klijenti te mogu pronaći prema uslugama i gradovima u kojima radiš. Dodaj kratak opis i fotografije svojih radova kako bi znali što mogu očekivati.</p></header><div className="panel">{emailConfirmed&&<div className="notice" role="status" style={{marginBottom:18}}>E-mail adresa uspješno je potvrđena. Dovrši svoj profil kako bi te klijenti mogli pronaći.</div>}{loadState==="loading"?<p className="muted" role="status">Učitavam profil…</p>:loadState==="error"?<div><p role="alert">Ne mogu učitati spremljeni profil. Za sada ne možeš uređivati podatke.</p><button type="button" className="light" onClick={()=>window.location.reload()}>Pokušaj ponovno</button></div>:<>
 <section aria-labelledby="contractor-onboarding-title" style={{background:"linear-gradient(135deg,#203d31,#2b5241)",color:"#fff",borderRadius:18,padding:"clamp(12px,3vw,20px)",marginBottom:16}}>
  <span className="eyebrow" style={{color:"var(--lime)"}}>RENOVA za izvođače</span>
  <h2 id="contractor-onboarding-title" style={{font:"800 clamp(23px,4vw,33px)/1.2 Manrope,sans-serif",margin:"8px 0"}}>Pripremi profil za nove upite</h2>
  <p style={{margin:"0 0 10px",color:"#e3eee6",lineHeight:1.55}}>{savedBasics?"Statusi se odnose na spremljene podatke.":"Za prvi profil dovoljni su naziv obrta ili tvrtke, matični grad i barem jedna usluga. Fotografije, opis i web možeš dodati poslije."}</p>
  <ol style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,215px),1fr))",gap:6,margin:0,padding:0,listStyle:"none"}}>
   {onboardingItems.map(item=><li key={item.number} style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:"3px 8px",background:"#f7f8f5",color:"var(--ink)",borderRadius:10,padding:"4px 8px",minWidth:0}}>
    <div style={{display:"grid",gap:2,minWidth:0}}><h3 style={{font:"800 14px Manrope,sans-serif",margin:0}}>{item.title}</h3>
     <small style={{color:item.done?"#31543a":"#634913"}}>{item.done&&<span aria-hidden="true">✓&nbsp;</span>}{item.status}</small>
    </div>
    <Link className={item.external?"btn lime":"btn light"} style={{padding:"5px 8px",minHeight:44,fontSize:12,whiteSpace:"normal",textAlign:"center"}} href={item.href} onClick={item.href==="#contractor-existing-photos"?()=>{const photos=document.getElementById("contractor-existing-photos");if(photos instanceof HTMLDetailsElement)photos.open=true;}:undefined} target={item.external?"_blank":undefined} rel={item.external?"noopener noreferrer":undefined} aria-label={item.external?item.action+" (otvara se u novoj kartici)":undefined}>{item.action}{item.external&&<span aria-hidden="true">↗</span>}</Link>
   </li>)}
  </ol>
  <details style={{marginTop:8}}>
   <summary style={{cursor:"pointer",minHeight:44,padding:"11px 0",fontWeight:800}}>Savjeti za dovršavanje profila</summary>
   <ul style={{margin:"4px 0 6px",paddingInlineStart:20,color:"#e3eee6",lineHeight:1.55}}>
    {onboardingItems.map(item=><li key={item.number}><strong>{item.title}:</strong> {item.description}</li>)}
   </ul>
  </details>
 </section>
 {savedBasics&&<p style={{margin:"0 0 18px"}}><Link href="/dashboard#otvoreni-projekti" className="btn light">Idi na otvorene projekte →</Link></p>}
 <form id="contractor-profile-form" className="form" onSubmit={save}>
  <div className="field"><label htmlFor="contractor-city">Matični grad</label><input id="contractor-city" required maxLength={100} value={city} onChange={e=>setCity(e.target.value)} placeholder="Npr. Osijek"/></div>
  <div className="field"><label htmlFor="contractor-areas">Ostali gradovi i područja rada (odvoji zarezima)</label><input id="contractor-areas" aria-describedby="contractor-areas-hint" value={areas} onChange={e=>setAreas(e.target.value)} placeholder="Npr. Đakovo, Vukovar, Vinkovci"/><small id="contractor-areas-hint" className="muted">Matični grad automatski se dodaje na prvo mjesto. Možeš navesti do 30 gradova i područja.</small></div>
  <div className="field"><label htmlFor="contractor-company">Naziv obrta ili tvrtke</label><input id="contractor-company" autoComplete="organization" required minLength={2} maxLength={120} value={company} onChange={e=>setCompany(e.target.value)} placeholder="Npr. Adaptacije Vila"/></div>
  <div className="field"><label htmlFor="contractor-services">Usluge (odvoji zarezima)</label><input id="contractor-services" required value={services} onChange={e=>setServices(e.target.value)} placeholder="Keramika, vodoinstalacije, adaptacije kupaonica"/></div>
  {!savedBasics&&<div className="notice" style={{margin:0}}><p style={{margin:"0 0 8px"}}>Provjeri osnovne podatke. Profil će biti dostupan klijentima tek nakon spremanja.</p><button id="contractor-first-save" type="submit" disabled={saving}>{saving?"Spremam…":"Spremi prvi profil"}</button></div>}
  {quickSaveFeedback&&message&&<div className="notice" role="status">{message}</div>}
  <div className="field"><label htmlFor="contractor-description">Opiši svoj posao</label><textarea id="contractor-description" maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Iskustvo, način rada, specijalizacija…"/></div>
  <div className="field"><label htmlFor="contractor-phone">Telefon</label><input id="contractor-phone" type="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={40} placeholder="+385…"/></div>
  <div className="field"><label htmlFor="contractor-logo">Logotip tvrtke (JPG, PNG ili WEBP, do 5 MB)</label>{logoPath&&!logoFile&&<img src={publicMediaUrl(logoPath)} alt={"Trenutačni logotip tvrtke "+company} style={{width:100,height:100,objectFit:"contain",background:"#fff",border:"1px solid var(--line)",borderRadius:12,padding:8,marginBottom:8}}/>}<input id="contractor-logo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setLogoFile(e.target.files?.[0]||null)}/><small className="muted">{logoFile?logoFile.name:logoPath?"Postojeći logotip je prikazan iznad. Odaberi novu sliku za zamjenu.":"Dodaj logotip kako bi klijenti lakše prepoznali tvrtku."}</small></div>
  <div className="field"><label htmlFor="contractor-gallery">Galerija završenih radova (do 12 fotografija, svaka do 5 MB)</label>{portfolioPaths.length>0&&<details id="contractor-existing-photos" style={{border:"1px solid var(--line)",borderRadius:10,padding:"0 10px",margin:"0 0 8px"}}><summary style={{minHeight:44,cursor:"pointer",padding:"11px 0",fontWeight:800}}>Spremljene fotografije ({savedPortfolioCount}){removedPortfolioPaths.length>0?" · "+removedPortfolioPaths.length+" za uklanjanje":""}</summary><div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:10,marginBottom:12}}>{portfolioPaths.map(path=>{const removed=removedPortfolioPaths.includes(path);return <div key={path} style={{border:"1px solid var(--line)",borderRadius:12,padding:8,opacity:removed ? 0.45 : 1}}><img src={publicMediaUrl(path)} alt="Fotografija iz galerije izvođača" style={{width:"100%",height:110,objectFit:"cover",borderRadius:8}}/><button type="button" className="light" style={{width:"100%",marginTop:8}} onClick={()=>setRemovedPortfolioPaths(current=>removed?current.filter(value=>value!==path):[...current,path])}>{removed?"Vrati fotografiju":"Ukloni fotografiju"}</button></div>;})}</div></details>}<input id="contractor-gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setGalleryFiles(Array.from(e.target.files||[]))}/><small className="muted">{galleryFiles.length?galleryFiles.length+" novih fotografija odabrano":portfolioPaths.filter(path=>!removedPortfolioPaths.includes(path)).length+" fotografija u galeriji."} Uklonjene fotografije brišu se nakon uspješnog spremanja profila.</small></div>
  <div className="field"><label htmlFor="contractor-website">Web stranica (nije obavezno)</label><input id="contractor-website" type="url" autoComplete="url" maxLength={255} value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://…"/></div>
  <button id="contractor-save" disabled={saving}>{saving?"Spremam…":"Spremi profil izvođača"}</button>{!quickSaveFeedback&&message&&<div className="notice" role="status">{message}</div>}
 </form></>}</div></div></main>;
}
