import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {createOpenAICompatible} from "@ai-sdk/openai-compatible";
import {generateText, jsonSchema, Output} from "ai";
const source=f=>stripTypeScriptTypes(readFileSync(f,"utf8")).replace(/^import.*$/gm,"").replace(/^export /gm,"");
const pure=new Function(source("lib/client-ai-plan.server.ts")+"\nreturn {planningContext,validatePlanningAdvice};")();
const sdk=new Function("createOpenAICompatible","generateText","jsonSchema","Output","planningContext","validatePlanningAdvice",
 source("lib/client-ai-gateway.server.ts")+"\nreturn {planWithGateway};")(createOpenAICompatible,generateText,jsonSchema,Output,pure.planningContext,pure.validatePlanningAdvice);
delete process.env.AI_GATEWAY_API_KEY;
assert.equal(await sdk.planWithGateway({preset:"bath-standard",areaM2:5,completed:0},"gateway"),null);
const fixture=spawn(process.execPath,["tests/client-ai/fixture.mjs"],{stdio:"inherit"});
try {
 for(let i=0;i<30;i++){
  try{await fetch("http://127.0.0.1:18766/ready");break;}catch{await new Promise(r=>setTimeout(r,100));}
 }
 const valid=await sdk.planWithGateway({preset:"bath-standard",areaM2:5,completed:2},"loopback");
 assert.equal(valid?.remaining[0]?.id,"systems");assert.equal(valid.questions.length,2);
 assert.equal(await sdk.planWithGateway({preset:"bath-complex",areaM2:5,completed:0},"loopback"),null);
 console.log("Official AI SDK to strict localhost compatibility protocol: schema passed, extra money rejected, no key no gateway request.");
}finally{fixture.kill();}
