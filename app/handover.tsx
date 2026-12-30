"use client";
import {useState} from "react";
import styles from "./handover.module.css";

const checks = [
  "Pregledaj svaku stavku dogovorene ponude s izvođačem.",
  "Isprobaj opremu i fotografiraj nedostatke.",
  "Zapiši tko otklanja svaki nedostatak i do kojeg datuma.",
  "Usporedi završni račun s ponudom i odobrenim izmjenama.",
  "Preuzmi jamstva i upute te potpiši zapisnik o primopredaji.",
];

export default function Handover() {
  const [done,setDone]=useState<boolean[]>(checks.map(()=>false));
  const count=done.filter(Boolean).length;
  return <details className={styles.sheet}>
    <summary>Provjera prije primopredaje <span aria-live="polite">{count} / {checks.length}</span></summary>
    <progress aria-label="Provjereno prije primopredaje" value={count} max={checks.length}/>
    <p>Oznake vrijede dok je stranica otvorena. Ne mijenjaju status projekta.</p>
    {checks.map((check,index)=><label key={check}>
      <input type="checkbox" checked={done[index]} onChange={()=>setDone(prev=>prev.map((value,i)=>index===i?!value:value))}/>
      {check}
    </label>)}
  </details>;
}
