import assert from "node:assert/strict";
import {readBoundedPreviewBytes} from "../../lib/bounded-preview-bytes.ts";

const encoded=new TextEncoder().encode('{"poruka":"čuvaj razmake i bajtove"}');
function post(chunks,headers={}){
 return new Request("http://127.0.0.1:3000/api/client-premium/stripe-webhook",{
  method:"POST",duplex:"half",headers,
  body:new ReadableStream({start(controller){for(const chunk of chunks)controller.enqueue(chunk);controller.close();}})
 });
}
const parsed=await readBoundedPreviewBytes(post([encoded.slice(0,13),encoded.slice(13)],{"content-length":String(encoded.length)}),encoded.length);
assert.equal(parsed.ok,true);assert.deepEqual(parsed.bytes,encoded);
assert.deepEqual(await readBoundedPreviewBytes(post([encoded],{"content-length":"1000"}),encoded.length),{ok:false,status:413});
assert.deepEqual(await readBoundedPreviewBytes(post([encoded.slice(0,8),encoded.slice(8)]),encoded.length-1),{ok:false,status:413});
assert.deepEqual(await readBoundedPreviewBytes(post([encoded],{"content-length":"1"}),encoded.length-1),{ok:false,status:413});
const invalid=new Request("http://127.0.0.1:3000/api/client-premium/stripe-webhook",{method:"POST"});
assert.deepEqual(await readBoundedPreviewBytes(invalid,encoded.length),{ok:false,status:400});
console.log("Webhook body cap reads original bytes, rejects oversize stream even without honest Content-Length and never calls Stripe.");
