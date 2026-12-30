import Link from "next/link";
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/ssr";
import {resolveEntitlement} from "@/lib/plan-catalog-data";
import PremiumEditor from "./premium-editor";

async function premiumUntil() {
  // Keep the editor closed until the client entitlement migration is released.
  if (process.env.RENOVA_CLIENT_PLANS_READY !== "true") return null;
  const store = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const db = createServerClient(url,key,{
      cookies:{getAll:()=>store.getAll(),setAll:()=>{}},
      global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})},
    });
    const {data:{user},error} = await db.auth.getUser();
    if (error || !user) return null;
    const profile = await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
    if (profile.error || profile.data?.role !== "client") return null;
    const plan = await db.from("client_subscriptions").select("plan,status,current_period_end").eq("client_id",user.id).maybeSingle();
    if (plan.error || !plan.data || resolveEntitlement("client",plan.data)!=="active") return null;
    return Date.parse(plan.data.current_period_end);
  } catch {
    return null;
  }
}

export default async function BathroomComparison(){
  const until = await premiumUntil();
  if (until) return <PremiumEditor until={until}/>;
  return <main className="page"><div className="wrap">
    <nav className="nav"><Link className="logo" href="/">RENOVA<span>.</span></Link><Link href="/pilot/osijek-kupaonica">← Opis renovacije</Link></nav>
    <header className="pagehead">
      <div><p className="eyebrow">Kupaonica · Premium za klijente</p><h1>Usporedi što zapravo dobivaš.</h1></div>
      <div>
        <p>Je li u obje cijene uključen odvoz? A hidroizolacija i PDV? Pogledaj kako te stavke mijenjaju ukupan iznos.</p>
        <Link className="btn lime" href="/pretplata?audience=client#primjer-usporedbe">Pogledaj izmišljeni primjer</Link>
        <p className="muted">Primjer je besplatan. Za unos i usporedbu vlastitih ponuda trebaš aktivan Premium. Kupnja još nije dostupna.</p>
        {process.env.RENOVA_CLIENT_PLANS_READY === "true" && <Link href="/prijava?role=client&mode=login&next=%2Fpilot%2Fosijek-kupaonica%2Fusporedba">Već imaš Premium? Prijavi se</Link>}
      </div>
    </header>
  </div></main>;
}
