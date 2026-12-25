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
    const [contractorResult, externalResult, outcomesResult] = await Promise.all([
      db.from("market_price_rollups")
        .select("city,category,item_name,unit,sample_count,p25_eur,median_eur,p75_eur,latest_quote_created_at")
        .order("city", { ascending: true })
        .order("category", { ascending: true })
        .limit(500),
      db.from("market_external_quote_rollups")
        .select("city,category,item_name,unit,sample_count,p25_eur,median_eur,p75_eur,latest_quote_created_at")
        .order("city", { ascending: true })
        .order("category", { ascending: true })
        .limit(500),
      db.from("project_actual_outcome_rollups")
        .select("city,property_type,area_band,sample_count,final_cost_per_m2_p25,final_cost_per_m2_median,final_cost_per_m2_p75,duration_days_median,duration_days_p25,duration_days_p75,cost_variance_percent_median")
        .order("city", { ascending: true })
        .order("property_type", { ascending: true })
        .limit(300),
    ]);

    if (contractorResult.error) throw contractorResult.error;
    // Actual-outcome view is optional until its migration is installed.
    const outcomeSchemaMissing = !!outcomesResult.error &&
      ["42P01", "PGRST205", "PGRST200"].includes(outcomesResult.error.code || "");
    if (outcomesResult.error && !outcomeSchemaMissing) {
      console.warn("RENOVA project outcome aggregates unavailable", outcomesResult.error);
    }
    const outcomes = outcomeSchemaMissing || outcomesResult.error ? [] : (outcomesResult.data || [])
      .map((row) => ({
        city: String(row.city || ""),
        property_type: String(row.property_type || ""),
        area_band: String(row.area_band || ""),
        sample_count: Number(row.sample_count || 0),
        final_cost_per_m2_p25: Number(row.final_cost_per_m2_p25 || 0),
        final_cost_per_m2_median: Number(row.final_cost_per_m2_median || 0),
        final_cost_per_m2_p75: Number(row.final_cost_per_m2_p75 || 0),
        duration_days_median: Number(row.duration_days_median || 0),
        duration_days_p25: Number(row.duration_days_p25 || 0),
        duration_days_p75: Number(row.duration_days_p75 || 0),
        cost_variance_percent_median: Number(row.cost_variance_percent_median || 0),
      }))
      .filter((row) => row.city && row.property_type && row.area_band && row.sample_count >= 5);
    // Keep contractor-price aggregates available while the optional,
    // consent-based external-offer migration is waiting to be applied.
    const contractorRows = (contractorResult.data || []).map((row) => ({ ...row, source_type: "accepted_contractor_quotes" }));
    const externalRows = externalResult.error ? [] : (externalResult.data || []).map((row) => ({ ...row, source_type: "consented_client_offers" }));

    // Both views expose only aggregates. Contractor quotes require three
    // distinct contractors; external offers require five distinct uploads.
    // Never return quote, project, client or contractor IDs.
    const rows = [...contractorRows, ...externalRows].map((row) => ({
      city: String(row.city || ""),
      category: String(row.category || ""),
      item_name: String(row.item_name || ""),
      unit: String(row.unit || ""),
      source_type: String(row.source_type || "accepted_contractor_quotes"),
      sample_count: Number(row.sample_count || 0),
      p25_eur: Number(row.p25_eur || 0),
      median_eur: Number(row.median_eur || 0),
      p75_eur: Number(row.p75_eur || 0),
      latest_quote_created_at: row.latest_quote_created_at || null,
    })).filter((row) =>
      row.city && row.category && row.item_name && row.unit &&
      row.sample_count >= (row.source_type === "consented_client_offers" ? 5 : 3) &&
      row.p25_eur >= 0 && row.p75_eur >= row.p25_eur
    );

    return NextResponse.json(
      { data: rows, outcomes, updated_at: new Date().toISOString() },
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
