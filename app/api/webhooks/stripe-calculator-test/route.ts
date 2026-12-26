import {NextResponse} from "next/server";
import {calculatorBillingConfig,calculatorBillingClients,calculatorPaymentHeaders,reconcileCalculatorTestEvent} from "@/lib/client-calculator-checkout.server";
export const runtime="nodejs";
const reply=(status:number)=>NextResponse.json({received:status===200},{status,headers:calculatorPaymentHeaders});
async function signedBody(request:Request){
  if(!request.body||Number(request.headers.get("content-length")||0)>262144)return null;
  const reader=request.body.getReader(), chunks:Uint8Array[]=[];
  let bytes=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      bytes+=value.length;
      if(bytes>262144){await reader.cancel();return null;}
      chunks.push(value);
    }
    return Buffer.concat(chunks,bytes);
  } finally {reader.releaseLock();}
}
export async function POST(request:Request){
  const config=calculatorBillingConfig(request);
  if(!config)return reply(404);
  const signature=request.headers.get("stripe-signature");
  if(!signature)return reply(400);
  const {stripe,db}=calculatorBillingClients(config);
  let event;
  try{
    const body=await signedBody(request);
    if(!body)return reply(413);
    event=stripe.webhooks.constructEvent(body,signature,config.signingSecret);
  }catch{return reply(400);}
  try{
    const command=await reconcileCalculatorTestEvent(stripe,event,config,async (id)=>{
      const owner=await db.rpc("lookup_client_calculator_test_order",{p_order:id});
      if(owner.error)throw new Error("owner lookup");
      return owner.data;
    });
    if(!command)return reply(200);
    const applied=await db.rpc("apply_client_calculator_test_checkout_event",command);
    return reply(!applied.error&&applied.data===true?200:503);
  }catch{return reply(503);}
}
