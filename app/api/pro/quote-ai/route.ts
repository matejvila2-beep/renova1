import {quoteAccess} from "@/app/ponude-radionica/access";
import {readDraftInput} from "@/app/ponude-radionica/ai-quote";
import {boundedText,quoteAssistantMode,suggestQuoteNote} from "@/app/ponude-radionica/ai-quote.server";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
function reply(status:number,payload:Record<string,string>){return Response.json(payload,{status,headers});}
export async function POST(request:Request){
 const url=new URL(request.url),mode=quoteAssistantMode(url.host);
 if(!mode||mode.origin!==url.origin)return reply(404,{error:"AI pomoć trenutačno nije dostupna."});
 if(request.headers.get("origin")!==mode.origin)return reply(403,{error:"Zahtjev nije dopušten."});
 const access=await quoteAccess();
 if(access.status!==200)return reply(access.status,{error:"Potrebni su prijava i aktivan izvođački Pro."});
 if(mode.kind==="preview"&&mode.userId!==access.userId)return reply(403,{error:"AI test nije dostupan tom računu."});
 if(request.headers.get("content-type")?.split(";")[0]!=="application/json")return reply(415,{error:"Nepodržan format."});
 if(Number(request.headers.get("content-length"))>512)return reply(413,{error:"Zahtjev je prevelik."});
 const raw=await boundedText(request.body,512);
 if(raw===null)return reply(413,{error:"Zahtjev je prevelik ili neispravan."});
 let input;
 try{input=readDraftInput(JSON.parse(raw));}catch{/* Invalid input never reaches provider. */}
 if(!input)return reply(400,{error:"Odaberi vrstu radova i stanje dogovora o materijalu."});
 const {data:quota,error}=await access.db.rpc("reserve_renova_pro_ai_attempt");
 if(error||!["ok","denied","limit"].includes(quota))return reply(503,{error:"AI provjera trenutačno nije dostupna. Ručna ponuda i dalje radi."});
 if(quota==="denied")return reply(403,{error:"Potreban je aktivan izvođački Pro."});
 if(quota==="limit")return reply(429,{error:"Dnevni AI limit je dosegnut. Ručna ponuda i dalje radi."});
 const draft=await suggestQuoteNote(input,mode);
 return draft?reply(200,{draft}):reply(502,{error:"AI nije vratio upotrebljiv nacrt. Možeš nastaviti ručno."});
}
