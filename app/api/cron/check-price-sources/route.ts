import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_SOURCE_HOSTS = new Set([
  "allorainterijeri.com",
  "www.adaptacije-rudi.org",
  "cijeneradova.hr",
  "tecton.hr",
  "majstor-pula.com",
  "fixer.com.hr",
  "juginfo.hr",
  "id-lux.com",
  "podaci.dzs.hr",
  "eojn.nn.hr",
  "jiromo.hr",
  "keramicarosijek.com",
  "keramicar-rijeka.com",
  "keramicar-split.com",
  "keramicar-sibenik.com",
  "elektricar-zadar.com",
  "majstori.majstoralata.hr",
  "najmajstor.hr",
  "www.trebam.hr",
  "www.1440mm.hr",
]);

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Source monitor is not configured" }, { status: 503 });
  }

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: sources, error } = await db.from("price_sources")
    .select("id,source_url,source_name,last_content_hash,changed_since_last_check")
    .eq("active", true)
    .order("created_at", { ascending: true })
    .limit(40);
  if (error) return NextResponse.json({ error: "Could not load price sources" }, { status: 500 });

  const results: Array<{ source: string; status: number | null; changed: boolean; error?: string }> = [];
  const sourceRows = sources || [];
  for (let index = 0; index < sourceRows.length; index += 10) {
    // Ten concurrent checks keep the worst-case 40-source run within the 60s function budget.
    const batch = sourceRows.slice(index, index + 10);
    const batchResults = await Promise.all(batch.map(async (source) => {
    let status: number | null = null;
    let hash: string | null = null;
    let failure: string | null = null;
    try {
      const parsed = new URL(source.source_url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password ||
          !ALLOWED_SOURCE_HOSTS.has(parsed.hostname.toLowerCase())) {
        throw new Error("Source host is not on the approved HTTPS allowlist");
      }
      let target = parsed;
      let response: Response | null = null;
      for (let redirects = 0; redirects <= 3; redirects += 1) {
        const candidate = await fetch(target.toString(), {
          method: "GET",
          redirect: "manual",
          cache: "no-store",
          headers: { "User-Agent": "RENOVA-PriceSourceMonitor/1.0" },
          signal: AbortSignal.timeout(10000),
        });
        if (candidate.status >= 300 && candidate.status < 400) {
          const location = candidate.headers.get("location");
          if (!location) throw new Error("Source returned a redirect without a location");
          const nextUrl = new URL(location, target);
          if (nextUrl.protocol !== "https:" || nextUrl.hostname !== parsed.hostname || nextUrl.username || nextUrl.password) {
            throw new Error("Redirect to another host or non-HTTPS URL is not allowed");
          }
          if (redirects === 3) throw new Error("Too many redirects");
          target = nextUrl;
          continue;
        }
        response = candidate;
        break;
      }
      if (!response) throw new Error("Source did not return a final response");
      status = response.status;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("text/html") && !contentType.includes("text/plain") && !contentType.includes("application/json")) {
        throw new Error("Unsupported content type");
      }
      const contentLength = Number(response.headers.get("content-length") || 0);
      if (contentLength > 1_000_000) throw new Error("Source page exceeds 1 MB check limit");
      if (!response.body) throw new Error("Source returned an empty response body");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > 1_000_000) {
          await reader.cancel();
          throw new Error("Source page exceeds 1 MB check limit");
        }
        chunks.push(value);
      }
      const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
      hash = createHash("sha256").update(body).digest("hex");
    } catch (e) {
      failure = e instanceof Error ? e.message.slice(0, 300) : "Unknown fetch error";
    }

    const changed = !!hash && !!source.last_content_hash && hash !== source.last_content_hash;
    const checkedAt = new Date().toISOString();
    const { error: updateError } = await db.from("price_sources").update({
      last_checked_at: checkedAt,
      last_http_status: status,
      last_content_hash: hash || source.last_content_hash,
      changed_since_last_check: source.changed_since_last_check || changed,
      last_error: failure,
      updated_at: checkedAt,
    }).eq("id", source.id);
    const { error: historyError } = await db.from("price_source_checks").insert({
      source_id: source.id,
      checked_at: checkedAt,
      http_status: status,
      content_hash: hash,
      changed,
      error: failure,
    });
    const writeError = updateError || historyError;
    return {
      source: source.source_name,
      status,
      changed,
      ...(failure ? { error: failure } : {}),
      ...(writeError ? { error: "Database write failed: " + writeError.message } : {}),
    };
    }));
    results.push(...batchResults);
  }

  return NextResponse.json({
    checked: results.length,
    changed: results.filter((item) => item.changed).length,
    failed: results.filter((item) => item.error).length,
    results,
    note: "Content changes are flagged for admin review; benchmark prices are never overwritten automatically.",
  });
}
