import {jsPDF} from "jspdf";

type QuoteItem = {
 name: string; category: string; quantity: number; unit: string;
 unit_price_eur: number; vat_rate_percent: number; price_includes_vat: boolean; line_total_eur: number;
};
export type QuoteDocument = {
 id: string; company?: string; project: string; city?: string; propertyType?: string;
 createdAt?: string; validUntil?: string | null; description?: string | null;
 total: number; items: QuoteItem[]; demo?: boolean;
};

const green="#24483B", lime="#BFD580", ink="#1C2925", muted="#52645D", line="#D9E5DD", paper="#F0F6F1";
const moneyFormat=new Intl.NumberFormat("hr-HR",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(value:number)=>moneyFormat.format(value)+" €";
const qty=new Intl.NumberFormat("hr-HR",{maximumFractionDigits:3});
const dateFormat=new Intl.DateTimeFormat("hr-HR",{timeZone:"Europe/Zagreb",dateStyle:"medium"});
const clean=(value:unknown)=>String(value??"").normalize("NFC").replace(/\r\n?/g,"\n").replace(/[^\n -\u017F\u018F\u0192\u2010-\u202F\u20AC\u2122\u2212\u25A1]/gu,"□").slice(0,3500);
// Match the quote form's cent rounding, including fractional quantities at half a cent.
const amount=(value:number)=>Math.round((value+Number.EPSILON)*100);
const date=(value:string|undefined|null)=>{
 if(!value)return "Nije navedeno";
 const parsed=new Date(value);
 return Number.isNaN(parsed.valueOf())?"Nije navedeno":dateFormat.format(parsed);
};

export function buildQuotePdf(data:QuoteDocument,fontBinary:string) {
 const pdf=new jsPDF({unit:"mm",format:"a4",compress:true,putOnlyUsedFonts:true});
 pdf.addFileToVFS("RenovaSans.ttf",fontBinary);
 pdf.addFont("RenovaSans.ttf","RenovaSans","normal");
 pdf.setFont("RenovaSans");
 pdf.setProperties({title:"RENOVA · Ponuda za renovaciju",subject:"Ponuda za radove i materijal",creator:"RENOVA"});
 const x=15,w=180,right=x+w;
 const number=(data.demo?data.id:data.id.slice(0,12)).toUpperCase();
 let y=0;
 function text(value:string,left:number,top:number,size=10,color=ink,align:"left"|"right"="left"){
  pdf.setFontSize(size).setTextColor(color).text(value,left,top,{align});
 }
 function wrap(value:string,max:number,size:number){
  pdf.setFontSize(size);
  return pdf.splitTextToSize(clean(value),max) as string[];
 }
 function rule(top:number){pdf.setDrawColor(line).setLineWidth(.25).line(x,top,right,top);}
 function start(first:boolean){
  pdf.setFillColor(green).rect(0,0,210,first?39:23,"F");
  text("RENOVA",x,first?15:14,first?13:11,lime);
  if(first){
   text("PONUDA ZA RENOVACIJU",x,29,22,"#FFFFFF");
   text(data.demo?"DEMO · NIJE ZA SLANJE":"PONUDA ZA RADOVE I MATERIJAL",right,15,8,lime,"right");
   y=47;
  }else{
   text((data.demo?"DEMO · ":"")+"PONUDA "+number,right,14,9,"#FFFFFF","right");
   y=33;
  }
 }
 function space(h:number){if(y+h>267){pdf.addPage();start(false);return true;}return false;}
 function blockLines(rows:string[],left:number,top:number,size=10,color=ink,step=5){
  rows.forEach((value,i)=>text(value,left,top+i*step,size,color));
 }
 function title(label:string){
  space(15);text(label,x,y,12,green);y+=7;
 }
 start(true);
 const issuer=wrap(data.company||"Naziv izvođača nije dostupan",79,12);
 const project=wrap(data.project||"Renovacija",79,12);
 const location=wrap([data.city,data.propertyType].filter(Boolean).join(" · "),79,9);
 const summaryHeight=18+Math.max(issuer.length,project.length)*5.5+location.length*4;
 pdf.setFillColor(paper).roundedRect(x,y,w,summaryHeight,2,2,"F");
 text("IZVOĐAČ",x+5,y+7,8,muted);
 text("PROJEKT",x+95,y+7,8,muted);
 blockLines(issuer,x+5,y+14,12,ink,5.5);
 blockLines(project,x+95,y+14,12,ink,5.5);
 blockLines(location,x+95,y+14+project.length*5.5,9,muted,4);
 y+=summaryHeight+6;
 text("Broj ponude: "+number,x,y,9);
 text("Datum: "+date(data.createdAt),x+65,y,9);
 text("Vrijedi do: "+date(data.validUntil),right,y,9,ink,"right");
 y+=12;

 const computed=data.items.map(item=>{
  const rate=Number(item.vat_rate_percent);
  const extended=Number(item.quantity)*Number(item.unit_price_eur);
  const total=amount(Number(item.line_total_eur));
  const calculated=amount(item.price_includes_vat?extended:extended*(1+rate/100));
  const net=amount(item.price_includes_vat?extended/(1+rate/100):extended);
  return {item,rate,total,net,tax:total-net,valid:Number.isFinite(net)&&calculated===total};
 });
 const matched=computed.length>0&&computed.every(entry=>entry.valid)&&computed.reduce((sum,row)=>sum+row.total,0)===amount(data.total);
 if(computed.length){
  title("Stavke ponude");
  function tableHeader(){
   pdf.setFillColor(paper).rect(x,y-4,w,9,"F");
   for(const [label,at] of [["Količina",x+89],["Jed. cijena",x+116],["PDV",x+135],["Ukupno",right-2]] as const)text(label,at,y+2,8,green,"right");
   text("Opis stavke",x+2,y+2,8,green);y+=8;
  }
  tableHeader();
  for(const [index,row] of computed.entries()){
   const {item,rate,total}=row;
   const name=wrap((index+1)+". "+item.name,65,9.5);
   const detail=wrap(item.category+" · "+(item.price_includes_vat?"PDV uključen":"PDV se dodaje"),65,7.5);
   const units=wrap(qty.format(Number(item.quantity))+" "+item.unit,19,8.5);
   const h=Math.max(12.5, name.length*4.2+detail.length*3.5+4, units.length*4.3+5);
   if(space(h+9))tableHeader();
   blockLines(name,x+2,y+2,9.5,ink,4.2);
   blockLines(detail,x+2,y+2+name.length*4.2,7.5,muted,3.5);
   units.forEach((value,i)=>text(value,x+89,y+2+i*4.3,8.5,ink,"right"));
   text(money(Number(item.unit_price_eur)),x+116,y+2,8.5,ink,"right");
   text(rate+"%",x+135,y+2,8.5,ink,"right");
   text(money(total/100),right-2,y+2,9,ink,"right");
   rule(y+h-4);y+=h;
  }
 }
 if(!matched){
  const note=computed.length?"Porezni sažetak nije prikazan jer se spremljeni i izračunati iznosi ne podudaraju. Ukupan iznos je iz spremljene ponude.":"Ova ponuda nema spremljene stavke ni podatke o PDV-u. Prikazan je samo spremljeni iznos.";
  const rows=wrap(note,w,9);
  space(rows.length*4.7+6);blockLines(rows,x,y,9,muted,4.7);y+=rows.length*4.7+6;
 }
 space(matched?42:25);
 if(matched){
  text("Neto iznos",x+89,y,9,muted);
  text(money(computed.reduce((sum,row)=>sum+row.net,0)/100),right,y,10,ink,"right");
  y+=6;text("PDV ukupno",x+89,y,9,muted);
  text(money(computed.reduce((sum,row)=>sum+row.tax,0)/100),right,y,10,ink,"right");y+=8;
 }
 pdf.setFillColor(green).roundedRect(x,y-2,w,16,2,2,"F");
 text(matched?"UKUPNO S PDV-om":"UKUPNO PREMA PONUDI",x+5,y+8,10,"#FFFFFF");
 text(money(data.total),right-5,y+8,17,"#FFFFFF","right");
 y+=22;
 title("Opis i uvjeti");
 const terms=wrap(data.description?.trim()||"Dodatni uvjeti nisu navedeni.",w,10);
 for(const value of terms){space(6);text(value,x,y,10);y+=5.2;}
 y+=5;
 const footer=data.demo?"Svi podaci u primjeru su izmišljeni. Dokument nije stvarna ponuda.":"Izvoz spremljene ponude iz RENOVE. Dokument nije račun ni zaseban ugovor.";
 for(let page=1;page<=pdf.getNumberOfPages();page++){
  pdf.setPage(page);rule(277);
  text(footer,x,282,7.5,muted);
  text(page+" / "+pdf.getNumberOfPages(),right,282,8,muted,"right");
  text("RENOVA · Ref. "+clean(data.id),x,287,7.5,muted);
 }
 return pdf;
}

export async function saveQuotePdf(data:QuoteDocument){
 const response=await fetch("/fonts/dejavu-sans-quote.ttf");
 if(!response.ok)throw new Error("Font nije dostupan.");
 const bytes=new Uint8Array(await response.arrayBuffer());
 let binary="";
 for(const byte of bytes)binary+=String.fromCharCode(byte);
 buildQuotePdf(data,binary).save("RENOVA-ponuda-"+data.id.slice(0,12)+".pdf");
}
