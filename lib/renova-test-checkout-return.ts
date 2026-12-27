export type TestCheckoutReturn={kind:"none"|"cancel"|"invalid"}|{kind:"confirm";id:string};

export function readTestCheckoutReturn(search:string):TestCheckoutReturn{
 const query=new URLSearchParams(search);
 const states=query.getAll("test_checkout");
 if(!states.length)return {kind:"none"};
 if(states.length!==1)return {kind:"invalid"};
 if(states[0]==="cancel")return {kind:"cancel"};
 if(states[0]!=="success")return {kind:"invalid"};
 const ids=query.getAll("session_id");
 return ids.length===1&&/^cs_test_[A-Za-z0-9]{10,180}$/.test(ids[0])?{kind:"confirm",id:ids[0]}:{kind:"invalid"};
}
