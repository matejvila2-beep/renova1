import { activeSocialProviders } from "@/lib/social-auth-server";
export async function GET(){
 return Response.json({providers:await activeSocialProviders()},{headers:{"Cache-Control":"no-store"}});
}
