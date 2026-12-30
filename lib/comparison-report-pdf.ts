import {jsPDF} from "jspdf";

type Row = {name:string; quantity:number; unit:string; scope?:string; material?:string;
  amount?:number; vat_mode?:string; vat_rate?:number|null; total?:number; vat?:number; includes_vat?:boolean};
type Evidence = {quotes?:{total:number;description?:string;items:Row[]}[];
  lines_a?:Row[];lines_b?:Row[];total_a?:number;total_b?:number;gross_a?:number|null;gross_b?:number|null;
  scope_matches?:boolean;scope_confirmed?:boolean;totals_match?:boolean;comparable?:boolean;
  duplicate_count?:number;unmatched?:number;questions?:string[];missing_a?:string[];missing_b?:string[]};
export type ComparisonReport={id:string;source_kind:"internal"|"external";created_at:string;project_title:string;quote_a:string;quote_b:string;evidence:Evidence};

const valid=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const eur=(n:unknown)=>valid(n)?new Intl.NumberFormat("hr-HR",{style:"currency",currency:"EUR"}).format(n).replace(/\u00a0/g," "):"Nije potvrđeno";
const clean=(s:string)=>String(s||"").normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
const list=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"&&!!clean(x)):[];
const fmt=(n:number)=>new Intl.NumberFormat("hr-HR",{maximumFractionDigits:3}).format(n);
const ink="#153E35",white="#FFFFFF",silver="#DAE2DC",body="#243F38",muted="#4E655D",rust="#934020";
function tax(r:Row,external:boolean){
 if(!external)return valid(r.vat)?"PDV "+fmt(r.vat)+" %"+(r.includes_vat?" uključen":" obračunat"):"PDV nejasan";
 if(r.vat_mode==="net"&&valid(r.vat_rate))return "neto + "+fmt(r.vat_rate)+" % PDV-a";
 return r.vat_mode==="gross"?"s PDV-om":"PDV nejasan";
}
function gross(r:Row,external:boolean){
 if(!external)return r.total;
 if(!valid(r.amount))return null;
 if(r.vat_mode==="gross")return r.amount;
 if(r.vat_mode==="net"&&valid(r.vat_rate)&&[0,5,13,25].includes(r.vat_rate))
   return Math.round(Math.round(r.amount*100)*(100+r.vat_rate)/100)/100;
 return null;
}
export function buildComparisonPdf(report:ComparisonReport,font:string){
 const pdf=new jsPDF({unit:"mm",format:"a4",compress:true,putOnlyUsedFonts:true});
 pdf.addFileToVFS("RenovaSans.ttf",font);pdf.addFont("RenovaSans.ttf","RenovaSans","normal");pdf.setFont("RenovaSans");
 pdf.setProperties({title:"RENOVA · Nalaz usporedbe ponuda",author:"RENOVA"});
 const external=report.source_kind==="external",e=report.evidence;
 const groups=["A","B"].map((label,i)=>{
   const q=e.quotes?.[i],rows=(external?(i===0?e.lines_a:e.lines_b):q?.items)||[];
   const total=external?(i===0?e.total_a:e.total_b):q?.total;
   const amount=external?(i===0?e.gross_a:e.gross_b):q?.total;
   return {label,rows,total,amount,desc:!external?q?.description:null,id:i===0?report.quote_a:report.quote_b};
 });
 const [a,b]=groups;
 const cents=(n:number)=>Math.round(n*100);
 const ok=e.comparable===true&&e.scope_matches===true&&e.scope_confirmed===true&&e.totals_match===true&&
   !e.duplicate_count&&!e.unmatched&&!list(e.missing_a).length&&!list(e.missing_b).length&&
   groups.every(g=>valid(g.total)&&valid(g.amount)&&cents(g.amount)===cents(g.total)&&g.rows.length>0&&
   g.rows.reduce((sum,r)=>sum+cents(gross(r,external)??0),0)===cents(g.amount)&&
   g.rows.every(r=>valid(gross(r,external))&&(external?(r.material==="included"||r.material==="excluded"):(valid(r.vat)&&typeof r.includes_vat==="boolean"))));
 const diff=ok?Math.round(Number(a.amount)*100)-Math.round(Number(b.amount)*100):0;
 const title=!ok?"Još nema pouzdane usporedbe":diff===0?"Obje ponude imaju isti iznos":
   "Ponuda "+(diff>0?"B":"A")+" niža je za "+eur(Math.abs(diff)/100);
 let y=0;
 const stamp=new Date(report.created_at).toLocaleDateString("hr-HR",{timeZone:"Europe/Zagreb"});
 const label=(s:string,x:number,top:number,pt=10,c=body,right=false)=>{
   pdf.setTextColor(c).setFontSize(pt).text(clean(s),x,top,{align:right?"right":"left"});
 };
 const wrap=(s:string,w:number,pt:number)=>pdf.setFontSize(pt).splitTextToSize(clean(s),w) as string[];
 const rule=(top:number)=>pdf.setLineWidth(.3).setDrawColor(silver).line(16,top,194,top);
 function page(){
   if(y!==0)pdf.addPage();
   pdf.setFillColor(ink).rect(0,0,210,25,"F");
   pdf.setDrawColor("#C4EE9C").setLineWidth(.75).lines([[0,-5],[4.5,-3],[4.5,3],[0,5],[-3,0],[0,-4],[-3,0],[0,4],[-3,0]],16,16.5);
   label("RENOVA",29,15.8,16,white);label("NALAZ USPOREDBE   /   "+stamp,194,15,9,white,true);
   y=36;
 }
 function room(h:number){if(y+h>267)page();}
 function paragraph(s:string,pt=10,c=body,x=16,w=178){
   const lines=wrap(s,w,pt),step=pt*.46;
   if(lines.length*step<218)room(lines.length*step);
   for(const l of lines){room(step);label(l,x,y,pt,c);y+=step;}
 }
 function heading(n:string,s:string){
   room(26);y+=2;label(n,16,y,10,muted);label(s,29,y,13,ink);y+=3.5;rule(y);y+=6;
 }
 page();
 paragraph(report.project_title,16,ink);y+=1;
 paragraph(external?"Vanjske ponude · ručni unos prema dokumentima":"Ponude izvođača iz projekta na RENOVI",9,muted);
 y+=1;room(53);
 pdf.setFillColor(ok?"#E8F4DB":"#FFF0E1").roundedRect(16,y,178,22,2,2,"F");
 label(title,21,y+9,14,ok?ink:rust);
 label(ok?"Isti opseg i uvjeti prema potvrdi klijenta. Usporedba iznosa s PDV-om.":"Stavke ili konačni iznosi nisu jednoznačno usporedivi. Zatraži pojašnjenje.",21,y+16,9,body);
 y+=26;
 groups.forEach((g,i)=>{
   const x=16+i*90;
   pdf.setFillColor("#F2F5F2").roundedRect(x,y,88,24,2,2,"F");
   label("PONUDA "+g.label+"   /   "+g.id.slice(0,8),x+5,y+7,9,muted);
   label(eur(g.amount),x+5,y+17,eur(g.amount).length>14?11:14,ink);
   if(valid(g.amount))label(ok?"s PDV-om":"iz stavki",x+83,y+17,8,muted,true);
 });
 y+=31;
 if(!e.totals_match)paragraph("Konačne iznose ili PDV treba provjeriti. Upisano: A "+eur(a.total)+" / B "+eur(b.total)+".",10,rust);
 if(!e.scope_confirmed)paragraph("Nije potvrđeno da obje ponude uključuju isti opseg, materijal i uvjete.",10,rust);
 if(e.duplicate_count)paragraph("Moguće ponavljanje stavki. Provjeri je li isti rad obračunat više puta.",10,rust);
 for(const [k,missing] of [["A",list(e.missing_a)],["B",list(e.missing_b)]] as const){
   if(missing.length)paragraph("Provjeri u ponudi "+k+": "+missing.join("; ")+".",10,rust);
 }
 for(const [index,g] of groups.entries()){
   heading("0"+(index+1),"Ponuda "+g.label+" · "+(external?"obračun po stavkama":"stavke izvođača"));
   if(g.desc){paragraph(g.desc,9,muted);y+=2;}
   if(!g.rows.length)paragraph("Ponuda nema dovoljno podataka o pojedinačnim stavkama.",10,rust);
   if(external&&valid(g.amount)&&g.rows.length&&g.rows.every(r=>r.vat_mode==="net"&&valid(r.amount))){
     const net=g.rows.reduce((sum,r)=>sum+cents(r.amount!),0);
     paragraph("Neto "+eur(net/100)+"   +   PDV "+eur((cents(g.amount)-net)/100)+"   =   "+eur(g.amount),10,ink);
     y+=2;
   }
   for(const row of g.rows){
     const value=gross(row,external),material=row.material==="included"?"materijal uključen":row.material==="excluded"?"bez materijala":"materijal nejasan";
     const note=[fmt(row.quantity)+" "+row.unit,external?row.scope:"",external?material:"",external?eur(row.amount):"",tax(row,external)].filter(Boolean).join(" · ");
     const names=wrap(row.name,121,10.5),notes=wrap(note,177,9);
     const h=names.length*5+notes.length*4.3+3;
     if(y+h>267){page();heading("0"+(index+1),"Ponuda "+g.label+" · nastavak");}
     label(eur(value),194,y,10.5,valid(value)?ink:rust,true);
     for(const line of names){label(line,16,y,10.5,ink);y+=5;}
     for(const line of notes){label(line,16,y,9,muted);y+=4.3;}
     y+=3;
   }
 }
 const questions=list(e.questions);
 if(!questions.length)questions.push(...(ok?["Možete li pisano potvrditi konačan iznos, rok i što se dodatno naplaćuje?"]:["Što je uključeno u cijenu, a što se doplaćuje?","Koji je konačni iznos s PDV-om za isti opseg i materijal?"]));
 heading("03","Pitanja za izvođače");
 for(const [i,q] of questions.entries()){
   const h=wrap(q,165,10).length*4.6+2;room(Math.min(h,220));label(String(i+1).padStart(2,"0"),16,y,9,muted);paragraph(q,10,body,29,165);y+=1.5;
 }
 for(let i=1;i<=pdf.getNumberOfPages();i++){
   pdf.setPage(i);rule(273);
   label("Vrijedi za spremljene podatke. Nije ponuda ni stručna potvrda radova.",16,280,8.5,muted);
   label("renova-dom.eu",16,287,8.5,ink);
   label("RENOVA   /   "+i+" od "+pdf.getNumberOfPages(),194,287,8.5,ink,true);
 }
 return pdf;
}
export async function saveComparisonPdf(report:ComparisonReport){
 const res=await fetch("/fonts/dejavu-sans-quote.ttf");if(!res.ok)throw new Error("Font nije dostupan.");
 const bytes=new Uint8Array(await res.arrayBuffer());let binary="";
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.slice(i,i+8192));
 buildComparisonPdf(report,btoa(binary)).save("RENOVA-usporedba-"+report.id.slice(0,8)+".pdf");
}
