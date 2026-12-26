import {createServer} from "node:http";
import sharp from "sharp";
const bodyImage=await sharp({create:{width:640,height:440,channels:3,background:"#f5f0e5"}}).composite([{input:Buffer.from('<svg width="640" height="440" xmlns="http://www.w3.org/2000/svg"><path fill="#d0d9ce" d="M70 50h500v248H70z"/><path fill="#b9ac95" d="M70 290h500l70 150H0z"/><rect x="352" y="130" width="147" height="160" fill="#ecf1ef"/><rect x="378" y="150" width="92" height="80" fill="#b5cec6"/><path fill="#756658" d="M165 210h130v106H165z"/><rect x="148" y="201" width="163" height="22" rx="8" fill="#f3efe3"/></svg>')}]).jpeg().toBuffer();
const out=JSON.stringify({data:[{b64_json:bodyImage.toString("base64")}]});
createServer(async(req,res)=>{
 try{
  if(req.method!=="POST"||req.url!=="/v1/images/edits")throw Error();
  const raw=[];let total=0;
  for await (const chunk of req){total+=chunk.length;if(total>1_800_000)throw Error();raw.push(chunk);}
  const form=await new Response(Buffer.concat(raw),{headers:{"Content-Type":req.headers["content-type"]}}).formData();
  const image=form.get("image"),prompt=form.get("prompt");
  const metadata=await sharp(Buffer.from(await image.arrayBuffer())).metadata();
  if([...form.keys()].sort().join()!=="image,model,n,output_format,prompt,quality,size"||form.get("n")!=="1"||form.get("quality")!=="low"||form.get("size")!=="1024x1024"||form.get("output_format")!=="jpeg"||image.name!=="room.jpg"||metadata.format!=="jpeg"||metadata.exif||metadata.xmp||metadata.iptc||
    typeof prompt!=="string"||!prompt.includes("bathroom")||prompt.includes("45,00")||prompt.includes("private-name")||form.get("model")!=="openai/gpt-image-2")throw Error();
  res.writeHead(200,{"content-type":"application/json","content-length":Buffer.byteLength(out)});res.end(out);
 }catch{res.writeHead(400);res.end("Invalid fixture request");}
}).listen(18767,"127.0.0.1");
