import Link from "next/link";

export type ClientJourneyKind="compare"|"work"|"brief"|"archive"|"empty";

const suggestions:Record<ClientJourneyKind,{title:string;text:string;inspiration?:boolean}>={
 compare:{
  title:"Usporedi isto s istim",
  text:"Prije odluke usporedi obuhvat radova, materijal, PDV i rok. Ako nešto nije navedeno, zatraži potvrdu prije prihvaćanja.",
 },
 work:{
  title:"Dogovori što slijedi",
  text:"Zapiši sljedeću fazu i rok. Ako se opseg ili iznos mijenjaju, potvrdi promjenu s izvođačem u porukama projekta.",
 },
 brief:{
  title:"Dopuni opis zahvata",
  text:"Za konkretniji razgovor pripremi mjere, nekoliko fotografija i popis onoga što želiš zadržati ili promijeniti.",
 },
 archive:{
  title:"Skupi ideje za sljedeću renovaciju",
  text:"Odaberi nekoliko primjera koji pokazuju što ti se sviđa prije nego kreneš s novim planom.",
  inspiration:true,
 },
 empty:{
  title:"Kreni od ideje za prostor",
  text:"Spremi nekoliko referenci ili zapiši što najprije želiš promijeniti. Lakše ćeš objasniti što očekuješ od renovacije.",
  inspiration:true,
 },
};

export default function ClientSuggestion({kind}:{kind:ClientJourneyKind}){
 const item=suggestions[kind];
 return <section aria-labelledby="client-suggestion-title" className="panel" style={{margin:"0 0 24px"}}>
  <span className="eyebrow">Praktičan savjet</span>
  <h2 id="client-suggestion-title" style={{margin:"4px 0"}}>{item.title}</h2>
  <p className="muted" style={{margin:"6px 0",maxWidth:"64ch"}}>{item.text}</p>
  {item.inspiration&&<Link className="btn light" href="/inspiracija" style={{marginTop:8}}>Pregledaj inspiraciju</Link>}
 </section>;
}
