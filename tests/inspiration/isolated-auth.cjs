const http=require("node:http");
const user={id:"01234567-89ab-4cde-8012-3456789abcde",aud:"authenticated",role:"authenticated",email:"fixture@renova.invalid",user_metadata:{role:"client"},app_metadata:{},created_at:"2026-12-01T00:00:00Z"};
http.createServer((request,response)=>{
 response.setHeader("Content-Type","application/json");
 if(!request.headers.authorization?.startsWith("Bearer ey")){response.writeHead(401);response.end(JSON.stringify({message:"Fixture requires an auth token"}));return;}
 if(request.url.startsWith("/auth/v1/user"))response.end(JSON.stringify(user));
 else if(request.url.startsWith("/rest/v1/profiles"))response.end(JSON.stringify([{role:"contractor"}]));
 else {response.writeHead(404);response.end("{}");}
}).listen(3107,"127.0.0.1");
