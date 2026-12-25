import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: "Market price aggregation is not configured.", data: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db
      .from("market_price_rollups")
      .select("city,category,item_name,unit,sample_count,p25_eur,median_eur,p75_eur,latest_quote_created_at")
      .order("city", { ascending: true })
      .order("category", { ascending: true })
      .limit(500);

    if (error) throw error;

    // The view exposes only P25/median/P75 aggregates with at least three
    // distinct contractors. Never return quote, project, client or contractor IDs.
    const rows = (data || []).map((row) => ({
      city: String(row.city || ""),
      category: String(row.category || ""),
      item_name: String(row.item_name || ""),
      unit: String(row.unit || ""),
      sample_count: Number(row.sample_count || 0),
      p25_eur: Number(row.p25_eur || 0),
      median_eur: Number(row.median_eur || 0),
      p75_eur: Number(row.p75_eur || 0),
      latest_quote_created_at: row.latest_quote_created_at || null,
    })).filter((row) =>
      row.city && row.category && row.item_name && row.unit &&
      row.sample_count >= 3 && row.p25_eur >= 0 &&
      row.p75_eur >= row.p25_eur
    );

    return NextResponse.json(
      { data: rows, updated_at: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } },
    );
  } catch (error) {
    console.error("RENOVA public market price rollup failed", error);
    return NextResponse.json(
      { error: "Market price aggregates are temporarily unavailable.", data: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
