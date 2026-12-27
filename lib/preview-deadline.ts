export function withPreviewDeadline<T>(promise:Promise<T>,limitMs:number,onLate?:(value:T)=>void,signal?:AbortSignal):Promise<T>{
 return new Promise<T>((resolve,reject)=>{
  let completed=false;
  const finish=()=>{clearTimeout(timer);signal?.removeEventListener("abort",cancel);};
  const cancel=()=>{
   if(completed)return;
   completed=true;finish();reject(new Error("Čitanje je prekinuto."));
  };
  const timer=setTimeout(()=>{
   if(completed)return;
   completed=true;finish();reject(new Error("Čitanje traje predugo. Probaj manje stranica ili čitljiviji sken."));
  },limitMs);
  promise.then(value=>{
   if(completed){onLate?.(value);return;}
   completed=true;finish();resolve(value);
  },error=>{
   if(completed)return;
   completed=true;finish();reject(error);
  });
  if(signal?.aborted)cancel();else signal?.addEventListener("abort",cancel,{once:true});
 });
}
