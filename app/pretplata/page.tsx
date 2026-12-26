import PlanCatalog from "./plan-catalog";

export default async function PretplataPage({searchParams}: {searchParams:Promise<{audience?:string|string[]}>}){
 const initialAudience=(await searchParams).audience==="client"?"client":"contractor";
 return <PlanCatalog key={initialAudience} initialAudience={initialAudience}/>;
}
