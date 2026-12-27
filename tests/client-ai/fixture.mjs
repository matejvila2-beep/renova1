import {createServer} from "node:http";
import assert from "node:assert/strict";
createServer(async(req,res)=>{
 if(req.url==="/ready"){res.writeHead(204);res.end();return;}
 let body="";for await(const chunk of req)body+=chunk;
 try{
  assert.equal(req.method,"POST");assert.equal(req.url,"/v1/chat/completions");
  assert.equal(req.headers.authorization,"Bearer local-synthetic-only");
  const x=JSON.parse(body);
  assert.equal(x.model,"openai/gpt-4.1-mini");
  assert.equal(x.response_format.type,"json_schema");
  assert.equal(x.response_format.json_schema.schema.additionalProperties,false);
  assert.deepEqual(x.messages.map(m=>m.role),["system","user"]);
  const context=JSON.parse(x.messages[1].content);
  assert.deepEqual(Object.keys(context).sort(),["questionIds","remaining","scenario"]);
  assert.ok(context.remaining.every(v=>/^[a-z]+$/.test(v)));
  const content=JSON.stringify(context.scenario==="bath-complex"
    ? {order:context.remaining,questions:["coverage"],price:999} : ["facade","roof"].includes(context.scenario)?{order:context.remaining,questions:context.questionIds.slice(0,2)}:{order:context.remaining,questions:["inspection","coverage"]});
  const out=JSON.stringify({id:"synthetic",object:"chat.completion",created:1,model:x.model,
   choices:[{index:0,finish_reason:"stop",message:{role:"assistant",content}}],
   usage:{prompt_tokens:20,completion_tokens:10,total_tokens:30}});
  res.writeHead(200,{"content-type":"application/json","content-length":Buffer.byteLength(out)});res.end(out);
 }catch(err){console.error(err.message);res.writeHead(400);res.end();}
}).listen(18766,"127.0.0.1");
