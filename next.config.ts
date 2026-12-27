import type { NextConfig } from "next";
const config:NextConfig={
 poweredByHeader:false,
 async headers(){
  return [{source:"/renova-ocr/v7-hrv1/:asset*",headers:[{key:"Cache-Control",value:"public, max-age=31536000, immutable"}]}];
 }
};
export default config;
