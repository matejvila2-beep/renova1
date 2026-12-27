import assert from "node:assert/strict";
import {readTestCheckoutReturn as read} from "../../lib/renova-test-checkout-return.ts";
const session="cs_test_ValidFixture123";
assert.deepEqual(read(""),{kind:"none"});
assert.deepEqual(read("?test_checkout=success&session_id="+session),{kind:"confirm",id:session});
assert.deepEqual(read("?test_checkout=cancel&session_id="+session),{kind:"cancel"});
for(const q of ["?test_checkout=success","?test_checkout=success&session_id=cs_live_ValidFixture123",
 "?test_checkout=success&session_id=cs_test_one","?test_checkout=success&session_id="+session+"&session_id="+session,
 "?test_checkout=success&test_checkout=cancel&session_id="+session]){
 assert.deepEqual(read(q),{kind:"invalid"},q);
}
console.log("Test checkout returns only confirm one well-formed sandbox session; cancel and malformed returns do not confirm.");
