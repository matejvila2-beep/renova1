type Size={width:number;height:number;mime:"image/png"|"image/jpeg"};
const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
export function scanImageSize(bytes:Uint8Array):Size|null{
 if(bytes.length<24)return null;
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(d.getUint32(0)===0x89504e47&&d.getUint32(4)===0x0d0a1a0a&&d.getUint32(12)===0x49484452){
  return {width:d.getUint32(16),height:d.getUint32(20),mime:"image/png"};
 }
 if(d.getUint16(0)!==0xffd8)return null;
 for(let pos=2,n=0;pos+3<bytes.length&&n++<1000;){
  if(bytes[pos++]!==255)return null;
  while(pos<bytes.length&&bytes[pos]===255)pos++;
  const marker=bytes[pos++];
  if(pos+2>bytes.length||marker===0xda||marker===0xd9)return null;
  const length=d.getUint16(pos);
  if(length<2||pos+length>bytes.length)return null;
  if(sof.has(marker)&&length>=7)return {width:d.getUint16(pos+5),height:d.getUint16(pos+3),mime:"image/jpeg"};
  pos+=length;
 }
 return null;
}
export function normalizeScanImageSize(size:Size):{width:number;height:number}|null{
 if(size.width<1||size.height<1||size.width>9000||size.height>9000||size.width*size.height>36_000_000)return null;
 const scale=Math.min(1,1650/Math.max(size.width,size.height));
 return {width:Math.max(1,Math.round(size.width*scale)),height:Math.max(1,Math.round(size.height*scale))};
}
