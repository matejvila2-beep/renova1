export type BoundedPreviewJson={ok:true;value:unknown}|{ok:false;status:400|413};
export async function readBoundedPreviewJson(request:Request,maxBytes:number):Promise<BoundedPreviewJson>{
 const advertised=request.headers.get("content-length");
 if(advertised&&/^\d+$/.test(advertised)&&Number(advertised)>maxBytes)return {ok:false,status:413};
 if(!request.body)return {ok:false,status:400};
 const input=request.body.getReader();
 const decoder=new TextDecoder("utf-8",{fatal:true});
 let bytes=0,text="";
 try{
  for(;;){
   const {done,value}=await input.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>maxBytes){void input.cancel().catch(()=>{});return {ok:false,status:413};}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
  return {ok:true,value:JSON.parse(text)};
 }catch{return {ok:false,status:400};}
 finally{input.releaseLock();}
}
