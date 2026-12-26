"use client";
import {createClient} from "@/lib/supabase/client";
import {planSignIn} from "./model";

export async function planClient(path:string){
 const db=createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error&&error.name!=="AuthSessionMissingError")throw error;
 if(!user||user.is_anonymous){window.location.replace(planSignIn(path));return {kind:"redirect"} as const;}
 const check=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(check.error)throw check.error;
 if(check.data?.role!=="client")return {kind:"denied"} as const;
 return {kind:"ready",db,userId:user.id} as const;
}
