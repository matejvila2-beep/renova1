import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";

export async function quoteAccess() {
 try {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return {status:503 as const};
  const jar=await cookies();
  const db=createServerClient(url,key,{
   cookies:{getAll:()=>jar.getAll(),setAll:()=>{/* Read-only check; do not mutate a session during print. */}},
  });
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user?.email_confirmed_at) return {status:401 as const};
  const {data,error:proError}=await db.rpc("has_contractor_pro");
  if(proError) return {status:503 as const};
  if(data!==true) return {status:403 as const};
  return {status:200 as const,db,userId:user.id};
 }catch{return {status:503 as const};}
}
