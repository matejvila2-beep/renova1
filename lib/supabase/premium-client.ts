import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";

// Read-only session. Never substitute a service key or trust a client-side plan.
export async function premiumClient(projectId:string|null=null) {
 const store=await cookies();
 if(!store.getAll().some(cookie=>cookie.name.startsWith("sb-")))return null;
 const db=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
  cookies:{getAll:()=>store.getAll(),setAll:()=>{}},
 });
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user)return null;
 const access=await db.rpc("project_premium_access",{p_project_id:projectId});
 return !access.error&&access.data===true?db:null;
}
