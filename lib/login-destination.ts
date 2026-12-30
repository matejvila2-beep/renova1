const defaultDestination="/dashboard";
const relativeOrigin="https://renova-return.invalid";
const localDestinations=new Set([
 "/", "/dashboard", "/novi-projekt", "/privatni-planer", "/moji-planovi", "/izvodac-profil", "/pretplata", "/ai", "/reset-lozinke",
 "/admin", "/admin/pregled", "/admin/cijene", "/admin/operativa", "/admin/preview", "/kalkulator", "/inspiracija", "/izvodaci",
 "/pilot/osijek-kupaonica", "/pilot/osijek-kupaonica/budzet", "/pilot/osijek-kupaonica/usporedba",
]);
const projectPath=/^\/(?:projekt|moji-planovi|admin\/korisnik)\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function safeLoginDestination(value:string|null):string{
 if(!value||value.length>1200||!value.startsWith("/")||value.startsWith("//")||/[\u0000-\u0020\u007f\\]/.test(value))return defaultDestination;
 try{
  const path=new URL(value,relativeOrigin);
  if(path.origin!==relativeOrigin||(!localDestinations.has(path.pathname)&&!projectPath.test(path.pathname)))return defaultDestination;
  return path.pathname+path.search;
 }catch{return defaultDestination;}
}

export function confirmationFallback(value:string|null){
 const next=safeLoginDestination(value);
 const params=new URLSearchParams({mode:"login",greska:"potvrda"});
 // A failed reset must return to the sign-in/recovery entry, not a reset form without a recovery session.
 if(next!==defaultDestination&&next.split("?")[0]!=="/reset-lozinke")params.set("next",next);
 return "/prijava?"+params.toString();
}
