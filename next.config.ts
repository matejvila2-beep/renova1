import type {NextConfig} from "next";
const noindexPaths=["/admin","/dashboard","/api","/auth","/prijava","/reset-lozinke","/novi-projekt","/privatni-planer","/projekt","/izvodac-profil","/moji-planovi","/pilot","/izvodac","/ai"];
const config:NextConfig={
 poweredByHeader:false,
 async headers(){
  return noindexPaths.map(path=>({source:path+"/:path*",headers:[{key:"X-Robots-Tag",value:"noindex, nofollow"}]}));
 },
};
export default config;
