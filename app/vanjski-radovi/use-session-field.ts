"use client";
import {useEffect,useState} from "react";

type Check<T>=(value:unknown)=>value is T;
export function quantity(parse:(s:string)=>number|null,allowZero=false):Check<string>{
 return (x):x is string=>typeof x==="string"&&x.length<=8&&(x===""||((parse(x)??-1)>=(allowZero?0:0.01)));
}
export function oneOf<T extends string>(choices:readonly T[]):Check<T>{
 return (x):x is T=>typeof x==="string"&&choices.includes(x as T);
}
export function listOf(choices:readonly string[]):Check<string[]>{
 return (x):x is string[]=>Array.isArray(x)&&x.length<=choices.length&&x.every(item=>typeof item==="string"&&choices.includes(item))&&new Set(x).size===x.length;
}
export function useSessionField<T>(field:string, initial:T, isValid:Check<T>){
 const [value,setValue]=useState(initial);
 const key="renova:exterior:v1:"+field;
 useEffect(()=>{
  try {
   const raw=sessionStorage.getItem(key);
   if(raw!==null&&raw.length<=1024){
    const restored:unknown=JSON.parse(raw);
    if(isValid(restored))setValue(restored);
   }
  } catch { /* Missing or unavailable storage must not block planning. */ }
 },[key,isValid]);
 return [value,(next:T)=>{
  setValue(next);
  try{
   if(Object.is(next,initial)||!isValid(next))sessionStorage.removeItem(key);
   else sessionStorage.setItem(key,JSON.stringify(next));
  } catch { /* The form still works without session storage. */ }
 }] as const;
}
