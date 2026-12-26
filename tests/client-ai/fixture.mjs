import {createServer} from "node:http";
import assert from "node:assert/strict";
createServer(async(req,res)=>{
 let body="";for await(const chunk of req)body+=chunk;
 try{
  assert.equal(req.method,"POST");assert.equal(req.url,"/plan");
  const x=JSON.parse(body);
  assert.deepEqual(Object.keys(x).sort(),["questionIds","remaining","scenario"]);
  assert.ok(x.remaining.every(v=>/^[a-z]+$/.test(v)));
  const out=JSON.stringify({order:x.remaining,questions:["inspection","coverage"]});
  res.writeHead(200,{"content-type":"application/json","content-length":Buffer.byteLength(out)});res.end(out);
 }catch{res.writeHead(400);res.end();}
}).listen(18766,"127.0.0.1");
