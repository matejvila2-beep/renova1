export type BoundedPreviewBytes={ok:true;bytes:Uint8Array}|{ok:false;status:400|413};

export async function readBoundedPreviewBytes(request:Request,maxBytes:number):Promise<BoundedPreviewBytes>{
 const advertised=request.headers.get("content-length");
 if(advertised&&/^\d+$/.test(advertised)&&Number(advertised)>maxBytes)return {ok:false,status:413};
 if(!request.body)return {ok:false,status:400};
 const input=request.body.getReader(), chunks:Uint8Array[]=[];
 let size=0;
 try{
  for(;;){
   const {done,value}=await input.read();
   if(done)break;
   size+=value.byteLength;
   if(size>maxBytes){void input.cancel().catch(()=>{});return {ok:false,status:413};}
   chunks.push(value);
  }
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return {ok:true,bytes};
 }catch{return {ok:false,status:400};}
 finally{input.releaseLock();}
}
