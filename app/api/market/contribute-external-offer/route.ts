import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const ALLOWED_CATEGORIES = new Set(["radovi", "materijal", "oprema", "ostalo"]);
const ALLOWED_VAT_RATES = new Set([0, 5, 13, 25]);

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    if (!token) return NextResponse.json({ error: "Prijavi se za dijeljenje ponude." }, { status: 401 });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json({ error: "Dijeljenje tržišnih podataka trenutačno nije konfigurirano." }, { status: 503 });
    }

    const userDb = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await userDb.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

    const body = await request.json().catch(() => null);
    const quoteId = typeof body?.quoteId === "string" ? body.quoteId : "";
    if (!/^[0-9a-f-]{36}$/i.test(quoteId)) {
      return NextResponse.json({ error: "Odaberi spremljenu vanjsku ponudu." }, { status: 400 });
    }
    if (body?.consent !== true || body?.consentVersion !== "2026-12-25-v1") {
      return NextResponse.json({ error: "Potrebna je izričita privola za anonimizirano dijeljenje." }, { status: 400 });
    }
    if (!Array.isArray(body?.lines) || body.lines.length < 1 || body.lines.length > 20) {
      return NextResponse.json({ error: "Dodaj od 1 do 20 valjanih stavki." }, { status: 400 });
    }

    const lines = body.lines.map((line: any) => {
      const name = typeof line?.name === "string" ? line.name.trim().slice(0, 160) : "";
      const category = typeof line?.category === "string" ? line.category : "";
      const unit = typeof line?.unit === "string" ? line.unit.trim().slice(0, 20) : "";
      const quantity = Number(line?.quantity);
      const lineTotal = Number(line?.lineTotal);
      const vatRate = Number(line?.vatRatePercent);
      const includesVat = line?.priceIncludesVat;
      if (name.length < 2 || !ALLOWED_CATEGORIES.has(category) || !unit ||
          !Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000 ||
          !Number.isFinite(lineTotal) || lineTotal <= 0 || lineTotal > 100_000_000 ||
          !ALLOWED_VAT_RATES.has(vatRate) || typeof includesVat !== "boolean") {
        throw new Error("Provjeri naziv, kategoriju, količinu, jedinicu, iznos i PDV svake stavke.");
      }
      const unitPrice = lineTotal / quantity;
      if (!Number.isFinite(unitPrice) || unitPrice > 100_000_000) {
        throw new Error("Jedinična cijena stavke nije valjana.");
      }
      return {
        category,
        item_name: name,
        unit,
        quantity: Number(quantity.toFixed(3)),
        unit_price_eur: Number(unitPrice.toFixed(2)),
        line_total_eur: Number(lineTotal.toFixed(2)),
        vat_rate_percent: vatRate,
        price_includes_vat: includesVat,
      };
    });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: quote, error: quoteError } = await admin.from("external_quotes")
      .select("id,project_id,client_id,total_eur")
      .eq("id", quoteId).eq("client_id", user.id).maybeSingle();
    if (quoteError) throw quoteError;
    if (!quote) return NextResponse.json({ error: "Ponuda nije pronađena ili joj nemaš pristup." }, { status: 404 });

    const { data: project, error: projectError } = await admin.from("projects")
      .select("client_id,city,property_type,area_m2")
      .eq("id", quote.project_id).maybeSingle();
    if (projectError) throw projectError;
    if (!project || project.client_id !== user.id) {
      return NextResponse.json({ error: "Nemaš pristup projektu ove ponude." }, { status: 403 });
    }
    const city = String(project.city || "").trim().slice(0, 100);
    if (!city) return NextResponse.json({ error: "Projekt mora imati uneseni grad za regionalnu analitiku." }, { status: 400 });

    const { data: contribution, error: contributionError } = await admin
      .from("market_external_quote_contributions")
      .insert({
        quote_id: quote.id,
        city,
        property_type: String(project.property_type || "").slice(0, 80) || null,
        area_m2: project.area_m2,
        total_eur: quote.total_eur,
        consented_at: new Date().toISOString(),
        consent_version: "2026-12-25-v1",
        status: "pending",
      })
      .select("id")
      .single();
    if (contributionError) {
      if (contributionError.code === "23505") {
        return NextResponse.json({ error: "Ova je ponuda već poslana na pregled tržišnih podataka." }, { status: 409 });
      }
      throw contributionError;
    }

    const { error: linesError } = await admin.from("market_external_quote_contribution_lines")
      .insert(lines.map((line: any) => ({ ...line, contribution_id: contribution.id })));
    if (linesError) {
      await admin.from("market_external_quote_contributions").delete().eq("id", contribution.id);
      throw linesError;
    }

    return NextResponse.json({
      ok: true,
      status: "pending",
      message: "Hvala! Anonimizirane stavke poslane su administratoru na provjeru. U javne procjene ulaze tek nakon odobrenja i dovoljnog broja uzoraka.",
    }, { status: 201 });
  } catch (error) {
    console.error("RENOVA external offer market contribution failed", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Ne mogu poslati ponudu na pregled.",
    }, { status: 400 });
  }
}
