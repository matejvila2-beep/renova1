import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {buildQuotePdf} from "../../lib/quote-pdf.ts";

const font=readFileSync(new URL("../../public/fonts/dejavu-sans-quote.ttf",import.meta.url)).toString("binary");
const row=(name,category,quantity,unit,price,vat,included,gross)=>({
 name,category,quantity,unit,unit_price_eur:price,vat_rate_percent:vat,price_includes_vat:included,line_total_eur:gross,
});
const demo={
 id:"DEMO-2027-001",demo:true,company:"Primjer Gradnja · demonstracijski izvođač",
 project:"Obnova kupaonice · 5,5 m²",city:"Osijek",propertyType:"Kupaonica",
 createdAt:"2026-12-26T14:00:00Z",validUntil:"2027-01-15",
 description:"Opseg: zaštita prolaza, uklanjanje stare keramike, hidroizolacija i ugradnja nove keramike. Sanitarije i novi vodovodni razvod nisu uključeni.\n\nPredviđeno trajanje: 6–8 radnih dana nakon dogovorenog početka. Uvjeti plaćanja u primjeru: 30 % po dogovoru početka, 70 % po primopredaji.",
 items:[
  row("Zaštita prostora i priprema","radovi",1,"kom",120,25,false,150),
  row("Uklanjanje keramike i odvoz","radovi",20,"m²",18,25,false,450),
  row("Hidroizolacija mokre zone","radovi",8,"m²",20,25,false,200),
  row("Oblaganje poda i zidova","radovi",20,"m²",30,25,false,750),
  row("Keramika, ljepilo i fuga","materijal",20,"m²",22.5,25,true,450),
  row("Završno brtvljenje i čišćenje","radovi",1,"kom",80,25,false,100),
 ],total:2100,
};
const dir=mkdtempSync(join(tmpdir(),"renova-pdf-"));
function convert(document,file){
 const pdf=buildQuotePdf(document,font);
 const bytes=Buffer.from(pdf.output("arraybuffer"));
 assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
 const path=join(dir,file);
 writeFileSync(path,bytes);
 return {text:execFileSync("pdftotext",["-layout",path,"-"],{encoding:"utf8"}),bytes,pages:pdf.getNumberOfPages()};
}
try{
 const sample=convert(demo,"demo.pdf");
 assert.equal(sample.pages,1);
 for(const expected of ["PONUDA ZA RENOVACIJU","DEMO","izvođač","čišćenje","UKUPNO S PDV-om","2.100,00 €","1.680,00 €","420,00 €","Sanitarije","2027."])assert.ok(sample.text.includes(expected),expected);
 const many=convert({...demo,demo:false,total:demo.total*2,items:[...demo.items,...demo.items],description:"Detalj obračuna. ".repeat(65)},"multi.pdf");
 assert.ok(many.pages>=2);
 assert.ok(many.text.includes("12. Završno brtvljenje i čišćenje"));
 assert.ok(many.text.includes("4.200,00 €"));
 assert.match(many.text,/2\s*\/\s*[23]/);
 const legacy=convert({...demo,items:[],total:710,validUntil:null},"legacy.pdf");
 assert.ok(legacy.text.includes("Nije navedeno")&&legacy.text.includes("710,00 €")&&!legacy.text.includes("PDV ukupno"));
 const rounding=convert({...demo,demo:false,total:0.58,items:[row("Zaštita","radovi",0.1,"m²",4.6,25,false,0.58)]},"rounding.pdf");
 assert.match(rounding.text,/Neto iznos\s+0,46 €/);
 assert.match(rounding.text,/PDV ukupno\s+0,12 €/);
 assert.match(rounding.text,/UKUPNO S PDV-om\s+0,58 €/);
 const inconsistent=convert({...demo,total:2101},"mismatch.pdf");
 assert.ok(inconsistent.text.includes("Porezni sažetak nije prikazan")&&inconsistent.text.includes("2.101,00 €")&&!inconsistent.text.includes("PDV ukupno"));
 if(process.argv[2])writeFileSync(process.argv[2],sample.bytes);
 console.log("PDF: demo, hrvatski znakovi, PDV, više stranica, stare i neusklađene ponude.");
}finally{rmSync(dir,{recursive:true,force:true});}
