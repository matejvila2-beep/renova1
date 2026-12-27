export const maxPdfBytes=3*1024*1024;
export const maxPdfPages=6;
export type PdfResult={pages:{number:number;lines:string[]}[];emptyPages:number[]};
export async function inspectBathroomPdf(file:Blob):Promise<PdfResult>{
 if(!file.size||file.size>maxPdfBytes)throw new Error("Odaberi PDF do 3 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(new TextDecoder().decode(bytes.subarray(0,5))!=="%PDF-")throw new Error("Ovo nije valjana PDF datoteka.");
 const {getDocumentProxy,extractText}=await import("unpdf");
 let proxy:Awaited<ReturnType<typeof getDocumentProxy>>|null=null;
 try{
  try{proxy=await getDocumentProxy(bytes,{disableAutoFetch:true,disableFontFace:true,useWorkerFetch:false,maxImageSize:1_000_000,stopAtErrors:true});}
  catch{throw new Error("PDF je oštećen, zaključan ili se ne može otvoriti.");}
  if(proxy.numPages<1||proxy.numPages>maxPdfPages)throw new Error("Probaj PDF s najviše 6 stranica.");
  const {text}=await extractText(proxy,{mergePages:false});
  if(text.reduce((n,page)=>n+page.length,0)>36000)throw new Error("Ovaj PDF sadrži previše teksta za probu.");
  const pages=text.map((page,i)=>({number:i+1,lines:page.split("\n").map(line=>line.trim()).filter(Boolean)}));
  return {pages,emptyPages:pages.filter(x=>!x.lines.length).map(x=>x.number)};
 }finally{
  if(proxy)await proxy.loadingTask.destroy().catch(()=>{});
 }
}
