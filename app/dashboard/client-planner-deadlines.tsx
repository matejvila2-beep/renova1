"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Deadline={id:string;title:string;due_at:string};
function localDay(){const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");}
export default function ClientPlannerDeadlines({userId}:{userId:string}){
 const [rows,setRows]=useState<Deadline[]>([]);
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),3500);
  async function load(){
   try{
    const {data,error}=await createClient().from("user_workspace_items")
     .select("id,title,due_at").eq("user_id",userId).eq("item_type","task").eq("is_done",false)
     .not("due_at","is",null).order("due_at",{ascending:true}).order("id",{ascending:true}).limit(3).abortSignal(controller.signal);
    if(active&&!controller.signal.aborted&&!error)setRows((data||[]) as Deadline[]);
   }catch{/* Optional private preview: planner failures must not affect regular dashboard content. */}
   finally{window.clearTimeout(timeout);}
  }
  void load();
  return()=>{active=false;window.clearTimeout(timeout);controller.abort();};
 },[userId]);
 if(!rows.length)return null;
 const today=localDay();
 return <section className="panel" aria-labelledby="planner-deadlines-title" style={{margin:"0 0 20px",padding:16}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
   <h2 id="planner-deadlines-title" style={{margin:0,fontSize:18}}>Rokovi iz planera</h2>
   <Link href="/privatni-planer" className="btn light">Otvori planer →</Link>
  </div>
  <ul style={{paddingLeft:20,margin:"10px 0 0"}}>
   {rows.map(row=><li key={row.id} style={{padding:"4px 0",overflowWrap:"anywhere"}}><strong>{row.title}</strong>{" · "}<time dateTime={row.due_at}>{new Date(row.due_at+"T12:00:00").toLocaleDateString("hr-HR")}</time>{row.due_at<today?" · Rok je prošao":row.due_at===today?" · Danas":""}</li>)}
  </ul>
 </section>;
}
