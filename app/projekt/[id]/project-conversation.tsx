"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";

export type ConversationPeer={id:string;name:string};
type Message={id:string;sender_id:string;recipient_id:string;body:string;created_at:string};
type History={peerId:string;status:"loading"|"ready"|"error";messages:Message[]};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ProjectConversation({projectId,actorId,isOwner,peers,peersUnavailable,onRetryPeers,quickReply}:{
 projectId:string;actorId:string;isOwner:boolean;peers:ConversationPeer[];peersUnavailable:boolean;
 onRetryPeers:()=>void;quickReply:boolean;
}){
 const [chosen,setChosen]=useState("");
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const [history,setHistory]=useState<History|null>(null);
 const [sending,setSending]=useState(false);
 const [revision,setRevision]=useState(0);
 const [status,setStatus]=useState("");
 const [error,setError]=useState("");
 const initialized=useRef(false);
 const sendLock=useRef(false);
 const inputRef=useRef<HTMLTextAreaElement>(null);

 // Only peers obtained through the project's membership policy are selectable.
 // A trusted deep link may preselect an exact peer; an unknown one never does.
 useEffect(()=>{
  if(!initialized.current&&!peersUnavailable){
   initialized.current=true;
   const requested=new URLSearchParams(location.search).get("razgovor");
   setChosen(peers.some(p=>p.id===requested)?requested!:peers.length===1?peers[0].id:"");
  }else if(chosen&&!peers.some(p=>p.id===chosen)){
   setChosen("");
  }else if(!chosen&&peers.length===1){
   setChosen(peers[0].id);
  }
 },[peers,peersUnavailable,chosen]);

 const peer=peers.find(item=>item.id===chosen);
 const peerId=peer?.id??"";
 const draft=drafts[peerId]??"";
 function setDraft(value:string){if(peerId)setDrafts(current=>({...current,[peerId]:value}));}
 const visibleHistory=history?.peerId===peerId?history:null;

 useEffect(()=>{
  if(!peerId||peersUnavailable||!uuid.test(peerId)||!uuid.test(actorId))return;
  let active=true;
  setHistory({peerId,status:"loading",messages:[]});
  const db=createClient();
  void (async()=>{
   try{
    // In addition to RLS, request only this exact pair, and never cache a
    // different conversation in the UI when a late response arrives.
    const {data,error}=await db.from("project_messages")
     .select("id,sender_id,recipient_id,body,created_at")
     .eq("project_id",projectId)
     .or(`and(sender_id.eq.${actorId},recipient_id.eq.${peerId}),and(sender_id.eq.${peerId},recipient_id.eq.${actorId})`)
     .order("created_at",{ascending:true}).order("id",{ascending:true});
    if(error)throw error;
    if(active)setHistory({peerId,status:"ready",messages:(data??[]).filter(m=>
     (m.sender_id===actorId&&m.recipient_id===peerId)||
     (m.sender_id===peerId&&m.recipient_id===actorId))});
   }catch{
    if(active)setHistory({peerId,status:"error",messages:[]});
   }
  })();
  return ()=>{active=false;};
 },[projectId,actorId,peerId,revision,peersUnavailable]);

 function pick(value:string){
  if(sendLock.current||!peers.some(item=>item.id===value)&&value!=="")return;
  setChosen(value);setStatus("");setError("");
  // Drafts stay separately attached to their intended recipient.
 }
 async function send(e:React.FormEvent){
  e.preventDefault();
  const body=draft.trim();
  if(sendLock.current||!peerId||visibleHistory?.status!=="ready"||!body||body.length>5000||peersUnavailable)return;
  sendLock.current=true;setSending(true);setError("");setStatus("");
  const recipient=peerId;
  try{
   const db=createClient();
   const {data:{user},error:authError}=await db.auth.getUser();
   if(authError||!user||user.id!==actorId)throw new Error("Prijava je istekla. Osvježi stranicu i ponovno se prijavi.");
   const {error}=await db.from("project_messages").insert({
    project_id:projectId,sender_id:user.id,recipient_id:recipient,body,
   });
   if(error)throw new Error("Poruka nije potvrđena. Provjeri razgovor prije ponovnog slanja.");
   setDrafts(current=>({...current,[recipient]:""}));
   setStatus("Poruka je spremljena u privatnom razgovoru.");setRevision(n=>n+1);
  }catch(err){
   setError(err instanceof Error?err.message:"Poruka nije potvrđena. Pokušaj ponovno nakon provjere razgovora.");
   setRevision(n=>n+1);
  }finally{sendLock.current=false;setSending(false);}
 }

 return <section className="section" id="razgovor" aria-labelledby="razgovor-naslov">
  <h2 id="razgovor-naslov">Razgovor</h2>
  <div className="panel">
   {peersUnavailable?<><p role="alert">Popis sudionika nije dostupan. Poruke se ne prikazuju dok se ne potvrdi tko može sudjelovati.</p><button type="button" className="light" onClick={onRetryPeers}>Pokušaj ponovno</button></>:peers.length===0?
    <p className="muted">{isOwner?"Razgovor će biti dostupan kada pozoveš izvođača ili prihvatiš njegov interes ili ponudu.":"Razgovor je dostupan kada te klijent uključi u projekt."}</p>:
    <>
     <p className="muted">Ovo je privatan razgovor između klijenta i jednog povezanog izvođača. Drugi izvođači ne vide ove poruke.</p>
     {isOwner&&peers.length>1&&<div className="field" style={{marginBottom:16}}>
      <label htmlFor="conversation-peer">Razgovor s izvođačem</label>
      <select id="conversation-peer" disabled={sending} value={chosen} onChange={event=>pick(event.target.value)} style={{width:"100%",minHeight:44}}>
       <option value="">Odaberi izvođača</option>{peers.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <small className="muted">Poruke i neposlane skice odvojene su po izvođaču.</small>
     </div>}
     {!peer?<p role="status">Odaberi s kim želiš razgovarati.</p>:<>
      <h3 style={{fontSize:16,overflowWrap:"anywhere"}}>{peer.name}</h3>
      {!visibleHistory||visibleHistory.status==="loading"?<p role="status">Učitavam razgovor…</p>:
       visibleHistory.status==="error"?<><p role="alert">Privatne poruke trenutačno nisu dostupne. Slanje je privremeno zaustavljeno.</p><button className="light" type="button" onClick={()=>setRevision(n=>n+1)}>Osvježi razgovor</button></>:<>
        <div className="list">
         {visibleHistory.messages.map(m=><article className="item" key={m.id} style={{alignItems:"flex-start",background:m.sender_id===actorId?"#f1f5ed":"#fff",borderColor:m.sender_id===actorId?"#dce8d3":"var(--line)"}}>
          <div style={{width:"100%",minWidth:0}}>
           <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginBottom:7}}>
            <strong style={{overflowWrap:"anywhere"}}>{m.sender_id===actorId?"Ti":peer.name}</strong>
            <small className="muted">{new Date(m.created_at).toLocaleString("hr-HR")}</small>
           </div><p style={{margin:0,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{m.body}</p>
          </div>
         </article>)}
        </div>
        {visibleHistory.messages.length===0&&<p className="muted">Još nema spremljenih poruka u ovom privatnom razgovoru.</p>}
        <form className="form" style={{marginTop:18}} onSubmit={send}>
         {quickReply&&<div><button type="button" className="light" disabled={sending||!!draft.trim()} onClick={()=>{setDraft("Hvala na upitu! Trenutačno ne mogu preuzeti ovaj posao.");inputRef.current?.focus();}}>Ne mogu preuzeti posao</button><p className="muted">Umetni predložak odgovora. Možeš ga urediti prije slanja.</p></div>}
         <div className="field"><label htmlFor="project-message">Poruka</label><textarea ref={inputRef} id="project-message" required maxLength={5000} value={draft} disabled={sending} onChange={e=>setDraft(e.target.value)}/></div>
         <small className="muted">Primatelj: {peer.name}</small>
         <button disabled={sending||!draft.trim()}>{sending?"Spremam…":"Pošalji poruku"}</button>
        </form>
       </>}
      {error&&<p role="alert" className="notice error" style={{marginTop:14}}>{error}</p>}
      {status&&<p role="status" className="notice" style={{marginTop:14}}>{status}</p>}
     </>}
    </>}
  </div>
 </section>;
}
