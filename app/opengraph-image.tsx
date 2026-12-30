import {ImageResponse} from "next/og";

export const alt="RENOVA · Planiraj renovaciju doma";
export const size={width:1200,height:630};
export const contentType="image/png";

export default function OpenGraphImage(){
 return new ImageResponse(
  <div style={{width:"100%",height:"100%",background:"#173f30",color:"#f8faf2",display:"flex",flexDirection:"column",justifyContent:"center",padding:"80px 90px",fontFamily:"sans-serif"}}>
   <div style={{display:"flex",alignItems:"center",gap:18,fontSize:38,fontWeight:700,color:"#d9f36b"}}><span style={{fontWeight:800}}>RENOVA.</span><span style={{fontSize:24,color:"#dfe9df"}}>Digitalni asistent za renovaciju</span></div>
   <div style={{fontSize:86,fontWeight:800,lineHeight:1.04,letterSpacing:"-3px",marginTop:54}}>Prvo isplaniraj radove.</div>
   <div style={{fontSize:72,fontWeight:700,lineHeight:1.08,color:"#d9f36b"}}>Onda zovi majstora.</div>
   <div style={{display:"flex",gap:20,fontSize:32,marginTop:42,color:"#dce9de"}}>Kalkulator · Plan radova · Ponude</div>
  </div>,size);
}
