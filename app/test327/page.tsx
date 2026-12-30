import {notFound} from "next/navigation";
import Panel from "./panel";
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export default function Test(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.RENOVA_BILLING_TEST_READY!=="true")notFound();
 return <Panel/>;
}
