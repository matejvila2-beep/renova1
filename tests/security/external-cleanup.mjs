import assert from 'node:assert/strict';
import {externalQuoteRejectionMessage as handle} from '../../lib/external-quote-cleanup.ts';
const path='client/project/upload.pdf';
for (const code of [undefined, '', '503','PGRST000','08006','57014']){
 let called=false;
 const message=await handle({code,message:"fixture"},path,async()=>{called=true});
 assert.equal(called,false);
 assert.match(message,/zadržan/);
}
for (const code of ['23514','42501','22001']){
 const message=await handle({code,message:"fixture"},path,async paths=>{
  assert.deepEqual(paths,[path]);
  return {data:[{name:path}],error:null};
 });
 assert.match(message,/je uklonjena/);
 for (const result of [{data:[],error:null},{data:[{name:'other'}],error:null},{data:null,error:new Error()},null]){
  const failure=await handle({code,message:"fixture"},path,async()=>{if(!result)throw new Error();return result});
  assert.match(failure,/nije potvrđeno/);
 }
}
console.log("PASS ambiguous saves never request removal; cleanup reports only exact-path confirmations.");
