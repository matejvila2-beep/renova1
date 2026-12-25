import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    overall_assessment: { type: "string" },
    score: { type: "integer", minimum: 0, maximum: 100 },
    price_position: { type: "string", enum: ["low", "fair", "high", "insufficient_data"] },
    price_position_reason: { type: "string" },
    risk_flags: { type: "array", items: { type: "string" } },
    missing_items: { type: "array", items: { type: "string" } },
    questions_for_contractor: { type: "array", items: { type: "string" } },
    strengths: { type: "array", items: { type: "string" } },
    next_steps: { type: "array", items: { type: "string" } },
    limitations: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "overall_assessment", "score", "price_position", "price_position_reason", "risk_flags", "missing_items", "questions_for_contractor", "strengths", "next_steps", "limitations"],
} as const;

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\\s+/i, "") || "";
  if (!token) return NextResponse.json({ error: "Prijavi se za izradu izvještaja." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
  const aiKey = process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY;
  if (!url || !anonKey || !serviceKey || !aiKey) return NextResponse.json({ error: "AI analiza nije potpuno konfigurirana." }, { status: 503 });

  const userDb = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: "Bearer " + token } } });
  const { data: { user }, error: authError } = await userDb.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const purchaseId = typeof body?.purchaseId === "string" ? body.purchaseId : "";
  if (!/^[0-9a-f-]{36}$/i.test(purchaseId)) return NextResponse.json({ error: "Kupnja nije valjana." }, { status: 400 });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: purchase, error: purchaseError } = await admin.from("external_quote_analysis_purchases")
    .select("id,client_id,project_id,external_quote_id,status,report,ai_input_tokens_total,ai_output_tokens_total,ai_cost_usd_estimate_total")
    .eq("id", purchaseId).eq("client_id", user.id).maybeSingle();
  if (purchaseError) throw purchaseError;
  if (!purchase) return NextResponse.json({ error: "Kupljena analiza nije pronađena." }, { status: 404 });
  if (purchase.status === "completed" && purchase.report) return NextResponse.json({ report: purchase.report, completed: true });
  if (purchase.status === "processing") return NextResponse.json({ error: "Analiza se već obrađuje. Osvježi za nekoliko trenutaka." }, { status: 409 });
  if (purchase.status !== "paid" && purchase.status !== "analysis_failed") return NextResponse.json({ error: "Analiza postaje dostupna nakon potvrđene uplate." }, { status: 402 });

  const { data: claimed, error: claimError } = await admin.from("external_quote_analysis_purchases")
    .update({ status: "processing", last_error: null, updated_at: new Date().toISOString() })
    .eq("id", purchaseId).eq("status", purchase.status).select("id").maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) return NextResponse.json({ error: "Analiza se već obrađuje. Osvježi za nekoliko trenutaka." }, { status: 409 });

  let measuredUsage: any = null;
  let modelUsed = "";
  try {
    const [{ data: quote, error: quoteError }, { data: project, error: projectError }] = await Promise.all([
      admin.from("external_quotes").select("id,client_id,project_id,file_path,file_name,mime_type,total_eur,notes").eq("id", purchase.external_quote_id).maybeSingle(),
      admin.from("projects").select("id,client_id,title,city,property_type,area_m2,budget_eur,description").eq("id", purchase.project_id).maybeSingle(),
    ]);
    if (quoteError) throw quoteError;
    if (projectError) throw projectError;
    if (!quote || quote.client_id !== user.id || !project || project.client_id !== user.id || quote.project_id !== project.id) {
      throw new Error("Ponuda ili projekt više nisu dostupni ovom računu.");
    }
    const { data: signed, error: signedError } = await admin.storage.from("external-quotes").createSignedUrl(quote.file_path, 600);
    if (signedError || !signed?.signedUrl) throw new Error("Ne mogu sigurno otvoriti spremljenu datoteku ponude.");

    const today = new Date().toISOString().slice(0, 10);
    const { data: benchmarkRows, error: benchmarkError } = await admin.from("price_benchmarks")
      .select("category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,source_name,observed_on,confidence,sample_count,price_is_floor")
      .eq("is_active", true).or("region.eq." + project.city + ",region.eq.Hrvatska")
      .gte("observed_on", new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10))
      .or("valid_until.is.null,valid_until.gte." + today).order("observed_on", { ascending: false }).limit(120);
    if (benchmarkError) throw benchmarkError;

    const isPdf = quote.mime_type === "application/pdf";
    const documentPart = isPdf
      ? { type: "input_file", file_url: signed.signedUrl, filename: quote.file_name }
      : { type: "input_image", image_url: signed.signedUrl, detail: "high" };
    const gatewayEnabled = Boolean(process.env.AI_GATEWAY_API_KEY);
    const model = process.env.OPENAI_MODEL || (gatewayEnabled ? "openai/gpt-6-astra" : "gpt-4o-mini");
    const aiResponse = await fetch(gatewayEnabled ? "https://ai-gateway.vercel.sh/v1/responses" : "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + aiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, store: false, max_output_tokens: 3500,
        input: [
          { role: "system", content: "Ti si pažljiv analitičar građevinskih i renovacijskih ponuda u Hrvatskoj. Analiziraj priloženi PDF ili fotografiju i vrati strukturiran izvještaj na hrvatskom. Ne izmišljaj stavke koje nisu vidljive. Ne zaključuj da je ponuda preskupa ili povoljna samo iz ukupnog iznosa: uzmi u obzir grad, vrstu objekta, površinu, opseg i referentne cijene ako su stvarno usporedive. Ako nedostaje količina, specifikacija, PDV, materijal, odvoz, zaštita, priprema, završna obrada, jamstvo ili rok, navedi kao nejasnoću, ne kao siguran propust. Razlikuj rizik od dokazane nepravilnosti. Ne daj pravni, porezni ni građevinski certifikat. Ocjena 0-100 je transparentnost i potpunost dokumenta, ne kvaliteta izvođača. Upozori da je ovo informativna AI analiza, a ne stručni nadzor ni jamstvo cijene." },
          { role: "user", content: [
            { type: "input_text", text: JSON.stringify({
              project: { title: project.title, city: project.city, property_type: project.property_type, area_m2: project.area_m2, budget_eur: project.budget_eur, description: project.description },
              uploaded_offer: { file_name: quote.file_name, total_eur: Number(quote.total_eur), client_notes: quote.notes },
              current_reference_data: benchmarkRows || [],
              instruction: "Pregledaj dokument. Usporedi samo relevantne referentne stavke; uz svaku procjenu navedi ograničenja zbog opsega, uzorka, datuma i PDV-a."
            }) },
            documentPart,
          ] },
        ],
        text: { format: { type: "json_schema", name: "renova_paid_quote_review", strict: true, schema } },
      }),
      signal: AbortSignal.timeout(45000),
    });
    const aiPayload: any = await aiResponse.json().catch(() => ({}));
    measuredUsage = aiPayload?.usage || null;
    modelUsed = String(aiPayload?.model || model);
    if (!aiResponse.ok || aiPayload.status !== "completed") {
      console.error("RENOVA paid quote analysis failed", aiResponse.status, aiPayload?.error?.code || aiPayload?.error?.type || "incomplete");
      throw new Error("AI trenutačno nije mogao dovršiti izvještaj. Pokušaj ponovno.");
    }
    const outputText = (aiPayload.output || []).flatMap((item: any) => item.type === "message" ? (item.content || []).filter((part: any) => part.type === "output_text").map((part: any) => part.text) : []).join("");
    if (!outputText) throw new Error("AI nije vratio čitljiv izvještaj.");
    const report = JSON.parse(outputText);
    const savedAt = new Date().toISOString();
    const inputTokens = Math.max(0, Number(measuredUsage?.input_tokens || 0));
    const outputTokens = Math.max(0, Number(measuredUsage?.output_tokens || 0));
    const inputRate = Number(process.env.RENOVA_AI_INPUT_USD_PER_1M);
    const outputRate = Number(process.env.RENOVA_AI_OUTPUT_USD_PER_1M);
    const ratesConfigured = Number.isFinite(inputRate) && inputRate >= 0 && Number.isFinite(outputRate) && outputRate >= 0;
    const runCost = ratesConfigured ? (inputTokens * inputRate + outputTokens * outputRate) / 1000000 : null;
    const previousCost = Number(purchase.ai_cost_usd_estimate_total || 0);
    const { error: saveError } = await admin.from("external_quote_analysis_purchases").update({
      status: "completed", report, completed_at: savedAt, updated_at: savedAt, last_error: null,
      ai_input_tokens_total: Number(purchase.ai_input_tokens_total || 0) + inputTokens,
      ai_output_tokens_total: Number(purchase.ai_output_tokens_total || 0) + outputTokens,
      ai_cost_usd_estimate_total: ratesConfigured ? previousCost + Number(runCost || 0) : purchase.ai_cost_usd_estimate_total,
      ai_model_last_used: modelUsed, ai_cost_recorded_at: ratesConfigured ? savedAt : null,
    }).eq("id", purchaseId).eq("status", "processing");
    if (saveError) throw saveError;
    return NextResponse.json({ report, completed: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analiza nije uspjela.";
    await admin.from("external_quote_analysis_purchases").update({
      status: "analysis_failed", last_error: message.slice(0, 500), updated_at: new Date().toISOString(),
    }).eq("id", purchaseId).eq("status", "processing");
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
