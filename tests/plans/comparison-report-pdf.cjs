const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),{execFileSync}=require("node:child_process"),vm=require("node:vm"),path=require("node:path"),os=require("node:os");
const src=ts.transpileModule(fs.readFileSync("lib/comparison-report-pdf.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const mod={exports:{}};vm.runInThisContext("(function(exports,require,module){"+src+"\n})")(mod.exports,require,mod);
const font=fs.readFileSync("public/fonts/dejavu-sans-quote.ttf").toString("base64");
const dir=process.env.SAMPLE_DIR||fs.mkdtempSync(path.join(os.tmpdir(),"renova-pdf-"));
function exportPdf(data,name){
 const pdf=mod.exports.buildComparisonPdf(data,font);
 const file=path.join(dir,name+".pdf");
 fs.writeFileSync(file,Buffer.from(pdf.output("arraybuffer")));
 return execFileSync("pdftotext",[file,"-"],{encoding:"utf8"}).replace(/\s+/g," ");
}
const a=[
 {name:"Demontaža, instalacije i keramika",quantity:1,unit:"kom",scope:"Zamjena kade tušem, 22 m² pločica",material:"excluded",amount:3600,vat_mode:"net",vat_rate:25},
 {name:"Hidroizolacija",quantity:1,unit:"kom",scope:"Pod i zidovi tuša",material:"included",amount:260,vat_mode:"net",vat_rate:25},
 {name:"Odvoz šute",quantity:1,unit:"kom",scope:"Utovar, prijevoz i zbrinjavanje",material:"included",amount:140,vat_mode:"net",vat_rate:25}
];
const b=a.map((r,i)=>({...r,amount:[4300,320,180][i],vat_mode:"gross",vat_rate:null}));
const base={id:"test-001",source_kind:"external",created_at:"2026-12-30T12:00:00Z",project_title:"Kupaonica u Osijeku · izmišljeni primjer",quote_a:"PRIM-01A",quote_b:"PRIM-01B"};
const final={scope_matches:true,scope_confirmed:true,comparable:true,totals_match:true,total_a:5000,total_b:4800,gross_a:5000,gross_b:4800,lines_a:a,lines_b:b,
 questions:["Uključuje li dogovorena cijena sav rad ako pločice i tuš nabavljam sam?","Možete li potvrditi datum završetka i uvjete plaćanja u pisanom obliku?"]};
const text=exportPdf({...base,evidence:final},"RENOVA-nakon-pojasnjenja");
for(const s of ["NALAZ USPOREDBE","Ponuda B niža je za 200,00 €","Hidroizolacija","Odvoz šute","5.000,00","4.800,00","325,00","175,00","5.000,00","25 % PDV-a","izmišljeni primjer","potvrditi datum"])assert.ok(text.includes(s),s);
const before={...final,lines_a:[{...a[0],vat_mode:"unknown",vat_rate:null}],gross_a:null,total_a:3600,comparable:false,scope_confirmed:false,totals_match:false,scope_matches:false,missing_a:["Hidroizolacija","Odvoz šute"],questions:["Je li 3.600 € konačna cijena s PDV-om ili je to neto iznos?","Uključuje li cijena hidroizolaciju poda i zidova tuša te odvoz šute?","Možete li poslati dopunjenu ponudu s konačnim iznosom?"]};
const unknown=exportPdf({...base,evidence:before},"RENOVA-prije-pojasnjenja");
assert.match(unknown,/Konačne iznose ili PDV treba provjeriti/);assert.match(unknown,/Provjeri u ponudi A: Hidroizolacija; Odvoz šute/);
for(const e of [before,{...final,duplicate_count:1},{...final,scope_confirmed:false},{...final,lines_a:[{...a[0],material:"unknown"}]}, {...final,totals_match:false},{...final,gross_a:4999.99},{...final,total_b:4800.01},{...final,comparable:undefined}]){
 const txt=exportPdf({...base,evidence:e},"unknown");
 assert.match(txt,/nisu jednoznačno/);assert.doesNotMatch(txt,/niža je|isti iznos/);
}
const item={name:"Četkanje i završna obrada",quantity:12,unit:"m²",vat:25,includes_vat:true};
const internal=exportPdf({...base,source_kind:"internal",evidence:{...final,quotes:[{total:40,items:[{...item,total:40}]},{total:70,items:[{...item,total:70}]}]}},"internal");
assert.match(internal,/Četkanje/);assert.match(internal,/Ponuda A niža je za 30,00/);
const rows=Array.from({length:20},(_,i)=>({...a[0],name:"Pločice ".repeat(13)+"br."+i,scope:"Opis većeg posla. ".repeat(16)}));
const many=exportPdf({...base,evidence:{...before,lines_a:rows,lines_b:rows}},"multi");
assert.equal(many.match(/br\.19/g).length,2);assert.match(many,/Pitanja za izvođače/);
if(!process.env.SAMPLE_DIR)fs.rmSync(dir,{recursive:true});
console.log("PASS PDF: Croatian text, VAT and gross totals, questions, no ranking when unclear, internal comparison and 40 long lines.");
