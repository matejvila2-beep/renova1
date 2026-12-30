import {cache} from "react";
import {cookies} from "next/headers";
import {notFound,redirect} from "next/navigation";
import {createServerClient} from "@supabase/ssr";

// Route guard only; the user-scoped client still relies on the existing database RLS.
export const requireRenovaOwner=cache(async()=>{
 const email=process.env.RENOVA_ADMIN_EMAIL?.trim().toLowerCase();
 const ownerId=process.env.RENOVA_ADMIN_USER_ID?.trim();
 if(!email||!ownerId)notFound();
 const jar=await cookies();
 const db=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
  cookies:{getAll:()=>jar.getAll(),setAll:()=>{/* Read-only server component; normal sign-in owns writes. */}},
  global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})},
 });
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user)redirect("/prijava?mode=login&next=%2Fadmin%2Fpregled");
 if(!user.email_confirmed_at||user.email?.trim().toLowerCase()!==email)notFound();
 if(user.id!==ownerId)notFound();
 const {data:profile,error:roleError}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(roleError||profile?.role!=="admin")notFound();
 return db;
});
