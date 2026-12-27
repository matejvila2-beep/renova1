import {maxPdfBytes} from "./bathroom-pdf-local-preview";
import {withPreviewDeadline} from "./preview-deadline";
import {normalizeScanImageSize,scanImageSize} from "./preview-scan-image";
export type ScanPage={number:number;url:string;text:string;confidence:number};
export async function scanQuotePdf(file:Blob,report:(message:string)=>void,signal?:AbortSignal):Promise<ScanPage[]>{
 if(signal?.aborted)throw new Error("Čitanje je prekinuto.");
 if(!file.size||file.size>8*1024*1024)throw new Error("Fotografija može imati do 8 MB, a PDF do 3 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 const isPdf=new TextDecoder().decode(bytes.subarray(0,5))==="%PDF-";
 if(!isPdf)return scanPhoto(file,bytes,report,signal);
 if(file.size>maxPdfBytes)throw new Error("Odaberi PDF do 3 MB.");
 const {getDocumentProxy,renderPageAsImage}=await import("unpdf");
 let doc:Awaited<ReturnType<typeof getDocumentProxy>>|null=null;
 let worker:Awaited<ReturnType<typeof import("tesseract.js").createWorker>>|null=null;
 const pages:ScanPage[]=[];
 try{
  try{doc=await withPreviewDeadline(getDocumentProxy(bytes,{disableAutoFetch:true,disableFontFace:true,useWorkerFetch:false,maxImageSize:8_000_000,stopAtErrors:true}),12000,late=>{void late.loadingTask.destroy().catch(()=>{});},signal);}
  catch(err){if(err instanceof Error&&err.message.startsWith("Čitanje"))throw err;throw new Error("PDF je oštećen, zaključan ili se ne može otvoriti.");}
  if(doc.numPages<1||doc.numPages>2)throw new Error("Proba skenova prihvaća najviše dvije stranice.");
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i);
   const v=page.getViewport({scale:1});
   if(!Number.isFinite(v.width)||!Number.isFinite(v.height)||v.width<=0||v.height<=0||Math.max(v.width,v.height)>4000)
    throw new Error("Dimenzije stranice su prevelike za probu.");
  }
  report("Učitavam hrvatski paket za čitanje teksta…");
  const {createWorker}=await import("tesseract.js");
  const root=window.location.origin+"/renova-ocr/v7-hrv1/";
  worker=await withPreviewDeadline(createWorker("hrv",1,{workerPath:root+"worker.min.js",corePath:root+"tesseract-core-lstm.wasm.js",langPath:root,workerBlobURL:false,cacheMethod:"none"}),35000,late=>{void late.terminate().catch(()=>{});},signal);
  for(let i=1;i<=doc.numPages;i++){
   report("Čitam stranicu "+i+" od "+doc.numPages+"…");
   const vp=(await doc.getPage(i)).getViewport({scale:1});
   const image=await withPreviewDeadline(renderPageAsImage(doc,i,{scale:Math.min(2.2,1650/Math.max(vp.width,vp.height))}),17000,undefined,signal);
   if(typeof image==="string")throw new Error("Sken nije moguće prikazati.");
   const blob=new Blob([image],{type:"image/png"});
   const {data}=await withPreviewDeadline(worker.recognize(blob),25000,undefined,signal);
   pages.push({number:i,url:URL.createObjectURL(blob),text:data.text.slice(0,20000),confidence:data.confidence});
  }
  return pages;
 }catch(e){for(const p of pages)URL.revokeObjectURL(p.url);throw e;}
 finally{
  if(worker)await worker.terminate().catch(()=>{});
  if(doc)await doc.loadingTask.destroy().catch(()=>{});
 }
}

async function scanPhoto(file:Blob,bytes:Uint8Array,report:(message:string)=>void,signal?:AbortSignal):Promise<ScanPage[]>{
 const source=scanImageSize(bytes);
 if(!source)throw new Error("Slika nije valjani JPG/PNG. Za HEIC probaj JPG ili PDF.");
 const dims=normalizeScanImageSize(source);
 if(!dims)throw new Error("Fotografija je prevelika po dimenzijama. Pokušaj je smanjiti ili podijeliti.");
 report("Pripremam fotografiju za čitanje…");
 const bitmap=await withPreviewDeadline(createImageBitmap(file,{resizeWidth:dims.width,resizeHeight:dims.height}),10000,late=>late.close(),signal);
 let pageImage:Blob;
 try{
  const c=document.createElement("canvas");c.width=bitmap.width;c.height=bitmap.height;
  const ctx=c.getContext("2d");if(!ctx)throw new Error("Slika nije dostupna u ovom pregledniku.");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0);
  pageImage=await withPreviewDeadline(new Promise<Blob>((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(new Error("Slika nije čitljiva.")),"image/png")),8000,undefined,signal);
 }finally{bitmap.close();}
 const {createWorker}=await import("tesseract.js");
 const root=window.location.origin+"/renova-ocr/v7-hrv1/";
 report("Učitavam hrvatski paket za čitanje teksta…");
 const worker=await withPreviewDeadline(createWorker("hrv",1,{workerPath:root+"worker.min.js",corePath:root+"tesseract-core-lstm.wasm.js",langPath:root,workerBlobURL:false,cacheMethod:"none"}),35000,late=>{void late.terminate().catch(()=>{});},signal);
 try{
  report("Čitam tekst s fotografije…");
  const {data}=await withPreviewDeadline(worker.recognize(pageImage),25000,undefined,signal);
  return [{number:1,url:URL.createObjectURL(pageImage),text:data.text.slice(0,20000),confidence:data.confidence}];
 }finally{await worker.terminate().catch(()=>{});}
}
