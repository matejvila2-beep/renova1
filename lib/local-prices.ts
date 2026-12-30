// Reviewed observations only. Never fall back to the wider benchmark table.
export async function loadLocalPrices<T>():Promise<T[]> {
 const response=await fetch("/api/local-prices",{cache:"no-store"});
 if(!response.ok)throw new Error("Nedostupan lokalni cjenik");
 const rows=await response.json();
 if(!Array.isArray(rows))throw new Error("Neispravan lokalni cjenik");
 return rows;
}
