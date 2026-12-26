import "server-only";
import {createOpenAICompatible} from "@ai-sdk/openai-compatible";
import {generateText, jsonSchema, Output} from "ai";
import {planningContext,validatePlanningAdvice} from "./client-ai-plan.server";

export async function planWithGateway(input:Parameters<typeof planningContext>[0], mode:"loopback"|"gateway"){
 const context=planningContext(input);
 const local=mode==="loopback";
 const key=local?"local-synthetic-only":process.env.AI_GATEWAY_API_KEY?.trim();
 if(!key)return null;
 const provider=createOpenAICompatible({name:"renova-vercel-gateway",
  baseURL:local?"http://127.0.0.1:18766/v1":"https://ai-gateway.vercel.sh/v1",
  apiKey:key,supportsStructuredOutputs:true,
  fetch:(url,init)=>fetch(url,{...init,redirect:"error",cache:"no-store"})});
 try{
  const result=await generateText({
   model:provider("openai/gpt-4.1-mini"),
   system:"Return only the schema. Keep the remaining step IDs in their supplied safety order. Select one to three distinct useful question IDs from the list only. No new IDs, prices, dates, durations, narrative or tools.",
   prompt:JSON.stringify(context),
   output:Output.object({schema:jsonSchema({type:"object",additionalProperties:false,required:["order","questions"],properties:{
    order:{type:"array",items:{type:"string"}},
    questions:{type:"array",minItems:1,maxItems:3,items:{type:"string",enum:context.questionIds}},
   }})}),
   maxRetries:0,maxOutputTokens:180,abortSignal:AbortSignal.timeout(local?3000:6000),
  });
  return validatePlanningAdvice(result.output,input);
 }catch{return null;}
}
