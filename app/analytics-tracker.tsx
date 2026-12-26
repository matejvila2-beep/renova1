"use client";

import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {getPublicAnalyticsPath,getPublicReferrerHost} from "@/lib/public-navigation";
import {createClient} from "@/lib/supabase/client";

export default function AnalyticsTracker(){
 const pathname=usePathname();
 useEffect(()=>{
  const publicPath=getPublicAnalyticsPath(window.location.hostname,pathname);
  if(!publicPath)return;
  try{
   let sessionId=sessionStorage.getItem("renova_analytics_session_v1");
   if(!sessionId){sessionId=crypto.randomUUID();sessionStorage.setItem("renova_analytics_session_v1",sessionId);}
   const referrerHost=getPublicReferrerHost(document.referrer);
   const width=window.innerWidth;
   const deviceType=width<640?"mobile":width<1024?"tablet":"desktop";
   void createClient().from("site_pageviews").insert({session_id:sessionId,path:publicPath,referrer_host:referrerHost,device_type:deviceType});
  }catch{
   // Analytics must never interrupt the visitor's navigation.
  }
 },[pathname]);
 return null;
}
