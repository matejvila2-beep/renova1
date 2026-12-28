import {quoteAccess} from "@/app/ponude-radionica/access";
import {quoteHtml,readQuote} from "@/app/ponude-radionica/quote";

const headers={
 "Cache-Control":"private, no-store, max-age=0",
 "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
 "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"
};
const error=(status:number,message:string)=>new Response(message,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
const maxBytes=24576;
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return error(403,"Zahtjev nije dopušten.");
 if(request.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded")return error(415,"Nepodržan format.");
 const access=await quoteAccess();
 if(access.status!==200)return error(access.status,"Za ispis je potrebna prijava i aktivna RENOVA Pro pretplata izvođača.");
 if(!request.body||Number(request.headers.get("content-length"))>maxBytes)return error(413,"Ponuda je prevelika.");
 const reader=request.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
 try {
  let size=0,body="";
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>maxBytes){await reader.cancel();return error(413,"Ponuda je prevelika.");}
   body+=decoder.decode(value,{stream:true});
  }
  body+=decoder.decode();
  const values=new URLSearchParams(body).getAll("quote");
  if(values.length!==1)return error(400,"Neispravna ponuda.");
  return new Response(quoteHtml(readQuote(JSON.parse(values[0]))),{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
 }catch{return error(400,"Provjeri nazive, količine, jedinične cijene i PDV stavki.");}
 finally{reader.releaseLock();}
}
