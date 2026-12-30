import Link from "next/link";
import {premiumClient} from "@/lib/supabase/premium-client";
import CompareBathroomQuotes from "./compare";

export default async function ComparisonPage(){
 if(await premiumClient())return <CompareBathroomQuotes/>;
 return <main className="page"><div className="wrap">
  <Link href="/">← RENOVA</Link>
  <h1>Usporedba dviju ponuda</h1>
  <p>Za usporedbu vlastitih ponuda potreban je aktivan Client Premium.</p>
  <Link className="btn" href="/pretplata?audience=client#primjer-usporedbe">Pogledaj izmišljeni primjer</Link>
 </div></main>;
}
