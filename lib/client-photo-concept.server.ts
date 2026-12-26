import "server-only";
import sharp from "sharp";
import {buildPremiumEstimate,type Benchmark} from "./client-ai-cost.server";

export const maxPhotoBytes=1_700_000;
const maxPixels=1_600_000;
const photoMimes={"image/jpeg":"jpeg","image/png":"png","image/webp":"webp"} as const;
export type ConceptInput={room:"bathroom";areaM2:number;budgetCents:number;scope:"bath-standard"|"bath-complex"};
export function conceptInput(form:FormData):ConceptInput|null{
 const expected=["area","budget","consent","image","room","scope"];
 if([...form.keys()].sort().join()!==expected.join()||form.get("consent")!=="1"||form.get("room")!=="bathroom")return null;
 const scope=form.get("scope");
 const area=form.get("area"),budget=form.get("budget");
 if((scope!=="bath-standard"&&scope!=="bath-complex")||typeof area!=="string"||!/^[456](?:[,.]\d{1,2})?$/.test(area)||
    typeof budget!=="string"||!/^(?:[1-9]\d{0,4})(?:[,.]\d{1,2})?$/.test(budget))return null;
 const areaM2=Number(area.replace(",",".")), budgetCents=Math.round(Number(budget.replace(",","."))*100);
 if(areaM2>6||budgetCents<100||budgetCents>5_000_000)return null;
 return {room:"bathroom",areaM2,budgetCents,scope};
}

export async function sanitizedJpeg(bytes:Buffer, mime:string):Promise<Buffer|null>{
 if(bytes.length<12||bytes.length>maxPhotoBytes||!Object.hasOwn(photoMimes,mime))return null;
 // Reject non-raster formats before calling the decoder. Never preserve original metadata/name.
 const header=mime==="image/jpeg"?bytes.subarray(0,3).equals(Buffer.from([255,216,255])):
 mime==="image/png"?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
 bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP";
 if(!header)return null;
 try{
  const decoded=sharp(bytes,{limitInputPixels:maxPixels,limitInputChannels:4,failOn:"warning",animated:false,autoOrient:true,ignoreIcc:true});
  const m=await decoded.metadata();
  if(m.format!==photoMimes[mime as keyof typeof photoMimes]||!m.width||!m.height||(m.pages??1)>1)return null;
  const jpeg=await decoded.resize({width:1024,height:1024,fit:"inside",withoutEnlargement:true})
    .flatten({background:"#ffffff"}).jpeg({quality:82}).toBuffer();
  return jpeg.length<=maxPhotoBytes?jpeg:null;
 }catch{return null;}
}

export function priceOptions(input:ConceptInput,rows:Benchmark[],today:string){
 const scopes=["tile-ready",input.scope] as const;
 return scopes.map(preset=>{
  const estimate=buildPremiumEstimate({preset,areaM2:input.areaM2,format:"json"},rows,today);
  const knownMin=estimate.totals.minEur;
  const budgetStatus=knownMin===null?"unknown":Math.round(knownMin*100)>input.budgetCents?"above":"undetermined";
  return {preset,title:preset==="tile-ready"?"Manji zahvat: samo pod na spremnoj podlozi":
   preset==="bath-complex"?"Veći zahvat: promjena rasporeda":"Širi obuhvat: isti raspored",estimate,budgetStatus};
 });
}

export function providerRequest(jpeg:Buffer,input:ConceptInput,mode:"fixture"|"sandbox"="fixture"){
 // Compatible with the established OpenAI Images Edits request. Only controlled scope and
 // sanitized pixels are sent: no filename, budget, measurements, address or URLs.
 const body=new FormData();
 // The hosted trial uses a documented editing model eligible for Gateway free credits.
 // Do not automatically retry with another model or fall through to a paid-tier image model.
 body.set("model",mode==="sandbox"?"bfl/flux-kontext-pro":"openai/gpt-image-2");
 body.set("n","1");
 if(mode==="fixture"){body.set("quality","low");body.set("size","1024x1024");body.set("output_format","jpeg");}
 body.set("image",new Blob([new Uint8Array(jpeg)],{type:"image/jpeg"}),"room.jpg");
 body.set("prompt",[
  "Create an original concept visualization for this bathroom, using the supplied photo only as layout/reference.",
  "Preserve camera angle, room dimensions, walls, openings, fixtures and service positions. Do not copy any text, logos, documents, artwork or people's likenesses into the result.",
  input.scope==="bath-complex"?"Suggest finish and storage improvements without implying that relocating services is approved or possible.":"Suggest modest finish, lighting and storage improvements without moving services.",
  "No prices, products, technical measurements, text or diagrams. One realistic interior image, not a quotation or a build plan.",
 ].join(" "));
 return body;
}

type ImageTransport={mode:"fixture"}|{mode:"sandbox";key:string};
export async function renderClientConcept(body:FormData,transport:ImageTransport):Promise<Buffer|null>{
 const fixture=transport.mode==="fixture";
 try{
  const result=await fetch(fixture?"http://127.0.0.1:18767/v1/images/edits":"https://ai-gateway.vercel.sh/v1/images/edits",{
   method:"POST",body,redirect:"error",cache:"no-store",
   headers:transport.mode==="sandbox"?{Authorization:"Bearer "+transport.key}:undefined,
   signal:AbortSignal.timeout(fixture?6000:48_000)
  });
  const n=result.headers.get("content-length"),cap=2_350_000;
  if(!result.ok||(n!==null&&(!/^\d+$/.test(n)||Number(n)<=0||Number(n)>cap))||!result.body)return null;
  const reader=result.body.getReader(),parts:Uint8Array[]=[];let total=0;
  try { for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;
    if(total>cap){await reader.cancel();return null;}parts.push(value);} }
  finally {reader.releaseLock();}
  const entries=JSON.parse(Buffer.concat(parts).toString("utf8"))?.data;
  if(!Array.isArray(entries)||entries.length!==1)return null;
  const b64=entries[0]?.b64_json;
  if(typeof b64!=="string"||b64.length>2_300_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))return null;
  const bytes=Buffer.from(b64,"base64");
  const mime=bytes[0]===137?"image/png":bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP"?"image/webp":"image/jpeg";
  return sanitizedJpeg(bytes,mime);
 }catch{return null;}
}
