export type Item={name:string;quantity:string;unit:string;unitPrice:string;vatRate:string;priceIncludesVat:boolean};
export const blank:Item={name:"",quantity:"1",unit:"kom",unitPrice:"",vatRate:"0",priceIncludesVat:true};
function clean(value:unknown,max:number,required=false){
 if(typeof value!=="string"||value.length>max||/[\u0000-\u001f\u007f]/.test(value)||required&&!value.trim())throw Error("Neispravan tekst");
 return value.trim();
}
function readNotes(value:unknown){
 if(value===undefined)return "";
 if(typeof value!=="string"||value.length>900||/[\u0000-\u0009\u000b-\u000c\u000e-\u001f\u007f]/.test(value))throw Error("Neispravna napomena");
 return value.replace(/\r\n?/g,"\n").trim();
}
function decimal(value:unknown,whole:number,precision:number){
 if(typeof value!=="string")throw Error("Neispravan broj");
 const m=value.trim().match(new RegExp("^([0-9]{1,"+whole+"})(?:[.,]([0-9]{1,"+precision+"}))?$"));
 if(!m)throw Error("Neispravan broj");
 return BigInt(m[1]+(m[2]||"").padEnd(precision,"0"));
}
function round(value:bigint,divisor:bigint){return (value+divisor/BigInt(2))/divisor;}
export function readQuote(value:unknown){
 if(!value||typeof value!=="object")throw Error("Neispravna ponuda");
 const v=value as Record<string,unknown>;
 if(!Array.isArray(v.items)||v.items.length<1||v.items.length>12)throw Error("Najviše 12 stavki");
 const items=v.items.map((row:Item)=>{
  if(!row||typeof row.priceIncludesVat!=="boolean")throw Error("Neispravna stavka");
  const name=clean(row.name,120,true),unit=clean(row.unit,20,true),quantity=decimal(row.quantity,5,3),unitPrice=decimal(row.unitPrice,6,2),vatRate=decimal(row.vatRate,3,2);
  if(quantity===BigInt(0)||vatRate>BigInt(10000))throw Error("Neispravna količina ili stopa");
  const gross=round(quantity*unitPrice*(row.priceIncludesVat?BigInt(10000):BigInt(10000)+vatRate),BigInt(10000000));
  return {name,unit,quantity,unitPrice,vatRate,included:row.priceIncludesVat,gross};
 });
 return {title:clean(v.title,100,true),issuer:clean(v.issuer,100,true),client:clean(v.client,100),notes:readNotes(v.notes),items,total:items.reduce((sum,row)=>sum+row.gross,BigInt(0))};
}
const esc=(x:string)=>x.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const money=(n:bigint)=>String(n/BigInt(100))+","+String(n%BigInt(100)).padStart(2,"0")+" €";
const qty=(n:bigint)=>String(n/BigInt(1000))+((n%BigInt(1000))?","+String(n%BigInt(1000)).padStart(3,"0").replace(/0+$/,""):"");
export function quoteHtml(q:ReturnType<typeof readQuote>){
 return '<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ponuda</title><style>body{font:16px/1.5 system-ui;margin:2rem auto;padding:0 1rem;max-width:52rem;color:#172820}h1{line-height:1.2}dl{margin:1rem 0}table{width:100%;border-collapse:collapse;font-size:.92rem}th,td{text-align:left;padding:.45rem;border-bottom:1px solid #ccc;overflow-wrap:anywhere}tr{break-inside:avoid}thead{display:table-header-group}@media print{.tip{display:none}body{margin:0}}</style></head><body><main><p class="tip">Za ispis ili PDF odaberi Ispis u izborniku preglednika.</p><h1>'+esc(q.title)+'</h1><p>Ponuditelj: '+esc(q.issuer)+(q.client?'<br>Za: '+esc(q.client):'')+'</p><table><thead><tr><th>Stavka</th><th>Količina</th><th>Jed. cijena</th><th>Ukupno</th></tr></thead><tbody>'+q.items.map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+qty(i.quantity)+' '+esc(i.unit)+'</td><td>'+money(i.unitPrice)+(i.included?' (konačna)':' + '+(i.vatRate/BigInt(100))+','+String(i.vatRate%BigInt(100)).padStart(2,"0")+'% PDV')+'</td><td>'+money(i.gross)+'</td></tr>').join("")+'</tbody></table><h2>Ukupno: '+money(q.total)+'</h2>'+(q.notes?'<h3>Napomena</h3><p style="white-space:pre-wrap">'+esc(q.notes)+'</p>':'')+'<p>Ovo je ponuda, nije račun.</p></main></body></html>';
}
