"use client";
import {useState} from "react";
import {addBriefQuestions,getBriefQuestions} from "@/lib/project-brief-questions";

export default function BriefQuestions({room,description,onChange}:{room:string;description:string;onChange:(value:string)=>void}){
 const questions=getBriefQuestions(room);
 const [message,setMessage]=useState<{value:string;text:string}|null>(null);
 function add(){
  const result=addBriefQuestions(description,questions);
  if(result.kind==="limit"){
   setMessage({value:description,text:"Nema dovoljno mjesta za pitanja. Opis nije promijenjen."});
   return;
  }
  if(result.kind==="already"){
   setMessage({value:description,text:"Ta su pitanja već u opisu."});
   return;
  }
  onChange(result.value);
  setMessage({value:result.value,text:"Pitanja su dodana na kraj opisa. Pregledaj ih prije slanja."});
 }
 return <details className="panel" style={{padding:14}}>
  <summary style={{cursor:"pointer",fontWeight:700}}>Pomoć za opis i usporedbu ponuda</summary>
  <p className="muted" style={{margin:"8px 0"}}>Prvo napiši što želiš mijenjati. Ako ti koriste, dodaj pitanja ispod da dobiješ ponude koje je lakše usporediti.</p>
  <ul style={{paddingInlineStart:20}}>{questions.map(question=><li key={question}>{question}</li>)}</ul>
  <button type="button" className="light" onClick={add}>Dodaj pitanja u opis</button>
  <p className="muted" role="status">{message?.value===description?message.text:""}</p>
 </details>;
}
