import "server-only";
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/ssr";
type Status="unavailable"|"guest"|"locked"|"ready";
type Access={status:Exclude<Status,"ready">}|{status:"ready";origin:string;mode:"loopback"|"gateway";userId:string;db:ReturnType<typeof createServerClient>};
function testConfig(request:Request,purpose:"planner"|"photo"){
 const env=process.env;
 if(env.RENOVA_CLIENT_AI_PLAN_TEST_READY!=="true"||env.VERCEL_ENV==="production")return null;
 const app=env.RENOVA_CLIENT_AI_PLAN_TEST_ORIGIN;
 const database=env.RENOVA_CLIENT_AI_PLAN_TEST_DATABASE_URL;
 const key=env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
 if(!app||!database||!key||env.NEXT_PUBLIC_SUPABASE_URL!==database)return null;
 try{
  const processUrl=new URL(request.url),db=new URL(database),origin=new URL(app);
  if(db.origin!==database||origin.origin!==app||db.hostname==="dgmviopnzgqdwrukkbmm.supabase.co")return null;
  if(env.VERCEL_ENV==="development"&&env.RENOVA_CLIENT_AI_PLAN_FIXTURE==="true"&&origin.protocol==="http:"&&origin.hostname==="127.0.0.1"&&
     processUrl.protocol==="http:"&&["127.0.0.1","localhost"].includes(processUrl.hostname)&&processUrl.port===origin.port&&
     db.protocol==="http:"&&db.hostname==="127.0.0.1")return {database,key,origin:app,mode:"loopback" as const};

  if(env.VERCEL_ENV==="preview"&&(purpose==="photo"||(env.RENOVA_CLIENT_AI_PLAN_GATEWAY_READY==="true"&&env.AI_GATEWAY_API_KEY?.trim()))&&
     processUrl.origin===app&&processUrl.protocol==="https:"&&processUrl.hostname.endsWith(".vercel.app")&&
     processUrl.hostname!=="renova-platform-eta.vercel.app"&&db.protocol==="https:"&&db.hostname.endsWith(".supabase.co"))
    return {database,key,origin:app,mode:"gateway" as const};
 }catch{return null;}
 return null;
}
export async function authorizeClientPlan(request:Request,purpose:"planner"|"photo"="planner"):Promise<Access>{
 const config=testConfig(request,purpose);
 if(!config)return {status:"unavailable"};
 try{
  const jar=await cookies();
  const db=createServerClient(config.database,config.key,{
   cookies:{getAll:()=>jar.getAll(),setAll:values=>values.forEach(({name,value,options})=>jar.set(name,value,options))}
  });
  const result=await db.auth.getUser();
  if(result.error&&result.error.name!=="AuthSessionMissingError"&&result.error.status!==401)return {status:"unavailable"};
  if(!result.data.user)return {status:"guest"};
  if(!result.data.user.email_confirmed_at)return {status:"locked"};
  const allowed=await db.rpc("has_client_ai_plan_premium",{p_livemode:false});
  if(allowed.error||typeof allowed.data!=="boolean")return {status:"unavailable"};
  return allowed.data?{status:"ready",origin:config.origin,mode:config.mode,userId:result.data.user.id,db}:{status:"locked"};
 }catch{return {status:"unavailable"};}
}
