import { activeSocialProviders, socialOrigin } from "@/lib/social-auth-server";
export async function GET(request:Request){
 return Response.json({providers:socialOrigin(request)?await activeSocialProviders():[]},{headers:{"Cache-Control":"no-store"}});
}
