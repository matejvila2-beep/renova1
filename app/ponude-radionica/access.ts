import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";

export async function quoteAccess() {
 const jar=await cookies();
 const db=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
  cookies:{getAll:()=>jar.getAll(),setAll:()=>{/* Read-only check; do not mutate a session during print. */}},
 });
 try {
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user?.email_confirmed_at) return {status:401 as const};
  const {data,error:proError}=await db.rpc("has_contractor_pro");
  if(proError||data!==true) return {status:403 as const};
  return {status:200 as const,db};
 }catch{return {status:503 as const};}
}
