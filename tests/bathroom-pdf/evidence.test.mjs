import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyPdfEvidence } from "../../lib/bathroom-pdf-evidence.ts";
const {pages,claims}=JSON.parse(readFileSync(new URL("./fictional-quotes.json",import.meta.url),"utf8"));
const all=Object.keys(claims).flatMap(document=>{
 const r=verifyPdfEvidence(pages[document],claims[document]);
 assert.deepEqual(r.rejected,[]);
 return r.accepted.map(e=>({document,...e}));
});
assert.equal(all.length,19);
assert.deepEqual(all.filter(a=>a.correctedPage).map(a=>[a.document,a.field,a.page]),[['B','total',2],['D','total',1]]);
assert.deepEqual(all.filter(a=>a.normalizedStatus).map(a=>[a.document,a.field,a.status]),[['B','waterproof','unclear']]);
assert.equal(all.find(e=>e.document==='B'&&e.field==='disposal').status,'excluded');
assert.equal(all.find(e=>e.document==='C'&&e.field==='total').status,'excluded_vat');
assert.equal(all.find(e=>e.document==='D'&&e.field==='total').status,'unknown_vat');
assert.deepEqual(verifyPdfEvidence(pages.A,{total:[1,"UKUPNO S PDV-om: 4.860,00 EUR","included_vat",1],tiles:[1,"Pločice izmišljene: 20,00 EUR","priced",2000]}).rejected,['tiles','total']);
assert.deepEqual(verifyPdfEvidence([pages.A[1],pages.A[1]],{total:claims.A.total}).rejected,['total']);
console.log("19 verified citations, 2 corrected pages, 1 clarified scope; misleading evidence rejected.");
