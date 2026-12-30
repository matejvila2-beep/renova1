import type {NextConfig} from "next";
const noindexPaths=["/admin","/dashboard","/api","/auth","/prijava","/reset-lozinke","/novi-projekt","/privatni-planer","/projekt","/izvodac-profil","/moji-planovi","/pilot","/izvodac","/ai"];
const config:NextConfig={
 poweredByHeader:false,
 async headers(){
  return [
   {source:"/:path*",headers:[
    {key:"X-Content-Type-Options",value:"nosniff"},
    {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
    {key:"Permissions-Policy",value:"microphone=(), usb=()"},
   ]},
   ...noindexPaths.map(path=>({source:path+"/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow"}]})),
   {source:"/admin/:path*",headers:[
    {key:"X-Frame-Options",value:"DENY"},
    {key:"Content-Security-Policy",value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"},
    {key:"Cache-Control",value:"private, no-store, max-age=0"},
   ]},
  ];
 },
};
export default config;
