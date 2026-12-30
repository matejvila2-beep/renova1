import {createHash} from "node:crypto";
import first from "./catalog0.json";
import second from "./catalog1.json";
import third from "./catalog2.json";
import fourth from "./catalog3.json";

// A provider's published tariff can cover multiple explicitly verified cities.
// Never infer neighbours, combine different scopes or average separate sources.
export const dynamic = "force-static";
export function GET(){
 const observations=[...first,...second,...third,...fourth];
 const rows=observations.flatMap(r=>r.cities.map(region=>{
  const id=region==="Osijek"&&r.item==="Polaganje podnih pločica – samo rad"&&r.provider==="ID-Lux Project"?"local-osijek-floor-labor":createHash("sha256").update(JSON.stringify([region,r.category,r.item,r.unit,r.provider,r.url,r.scope])).digest("hex").slice(0,32);
  return {
   id,region,category:r.category,item_name:r.item,unit:r.unit,price_min_eur:r.low,price_max_eur:r.high,
   price_is_floor:r.floor,scope:r.scope,includes:[r.scope],excludes:["PDV: "+r.vat,r.conditions].filter(Boolean),
   source_name:r.provider,source_url:r.url,source_type:"public_price_list",
   observed_on:r.checked,valid_until:null,confidence:"limited",sample_count:1
  };
 }));
 return Response.json(rows.sort((a,b)=>a.item_name.localeCompare(b.item_name,"hr")));
}
