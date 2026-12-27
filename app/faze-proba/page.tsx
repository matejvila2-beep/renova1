import {notFound} from "next/navigation";
import PhaseDemo from "./phase-demo";
export const dynamic="force-dynamic";
export default function Page(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 return <PhaseDemo/>;
}
