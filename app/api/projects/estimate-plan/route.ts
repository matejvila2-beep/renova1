import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;

type GeneratedTask = {
  title: string;
  category: string;
  unit: string;
  quantity: number;
  work_days_min: number;
  work_days_max: number;
  waiting_days_min: number;
  waiting_days_max: number;
  sequence: number;
  rationale: string;
};
type GeneratedPhase = { title: string; sequence: number; tasks: GeneratedTask[] };
const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    assumptions: { type: "array", items: { type: "string" } },
    exclusions: { type: "array", items: { type: "string" } },
    phases: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          sequence: { type: "integer" },
          tasks: {
            type: "array",
            minItems: 1,
            maxItems: 8,
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                title: { type: "string" },
                category: { type: "string" },
                unit: { type: "string" },
                quantity: { type: "number" },
                work_days_min: { type: "integer" },
                work_days_max: { type: "integer" },
                waiting_days_min: { type: "integer" },
                waiting_days_max: { type: "integer" },
                sequence: { type: "integer" },
                rationale: { type: "string" },
              },
              required: ["title", "category", "unit", "quantity", "work_days_min", "work_days_max", "waiting_days_min", "waiting_days_max", "sequence", "rationale"],
            },
          },
        },
        required: ["title", "sequence", "tasks"],
      },
    },
  },
  required: ["summary", "assumptions", "exclusions", "phases"],
} as const;

function addDays(date: Date, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
}
function round(value: number) { return Math.round((value + Number.EPSILON) * 100) / 100; }
function cleanText(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
    if (!token) return NextResponse.json({ error: "Prijavi se za izradu plana." }, { status: 401 });
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
    const aiKey = process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY;
    if (!url || !anonKey || !serviceKey) return NextResponse.json({ error: "Baza nije konfigurirana." }, { status: 503 });
    if (!aiKey) return NextResponse.json({ error: "AI procjena nije konfigurirana. Potrebno je dodati AI_GATEWAY_API_KEY u Vercel Preview okruženje." }, { status: 503 });

    const userDb = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await userDb.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

    const body = await request.json().catch(() => null);
    const projectId = typeof body?.projectId === "string" ? body.projectId : "";
    if (!/^[0-9a-f-]{36}$/i.test(projectId)) return NextResponse.json({ error: "Projekt nije valjan." }, { status: 400 });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const [{ data: project, error: projectError }, { data: profile, error: profileError }] = await Promise.all([
      admin.from("projects").select("id,client_id,title,property_type,city,area_m2,budget_eur,description,status").eq("id", projectId).maybeSingle(),
      admin.from("profiles").select("id,role").eq("id", user.id).maybeSingle(),
    ]);
    if (projectError) throw projectError;
    if (profileError) throw profileError;
    if (!project || project.client_id !== user.id || profile?.role !== "client") {
      return NextResponse.json({ error: "Samo vlasnik projekta s klijentskim računom može izraditi procjenu." }, { status: 403 });
    }
    if (["completed", "cancelled"].includes(project.status)) {
      return NextResponse.json({ error: "Za dovršen ili otkazan projekt ne može se izraditi novi početni plan." }, { status: 409 });
    }

    const projectAreaBand = Number(project.area_m2) <= 50 ? "0–50 m²" : Number(project.area_m2) <= 100 ? "51–100 m²" : Number(project.area_m2) <= 150 ? "101–150 m²" : "150+ m²";
    const [{ data: benchmarks, error: benchmarkError }, { data: guides, error: guideError }, { data: actualGuides, error: actualGuidesError }, { data: existingEstimate }] = await Promise.all([
      admin.from("price_benchmarks").select("id,category,item_name,unit,region,price_min_eur,price_max_eur,scope,includes,excludes,source_name,source_url,source_type,observed_on,valid_until,confidence,sample_count,price_is_floor").eq("is_active", true).gte("observed_on", new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10)).or("valid_until.is.null,valid_until.gte." + new Date().toISOString().slice(0, 10)).order("observed_on", { ascending: false }).limit(500),
      admin.from("renovation_duration_guides").select("category,unit,region,units_per_workday_min,units_per_workday_max,setup_days_min,setup_days_max,sequence_group,waiting_days_min,waiting_days_max,methodology,confidence,sample_count").eq("is_active", true).limit(200),
      admin.from("project_phase_actual_rollups").select("city,property_type,area_band,phase,category,unit,sample_count,units_per_workday_p25,units_per_workday_median,units_per_workday_p75,actual_cost_per_unit_p25,actual_cost_per_unit_median,actual_cost_per_unit_p75,actual_days_median").eq("city", project.city).eq("property_type", project.property_type).eq("area_band", projectAreaBand).limit(200),
      admin.from("project_estimates").select("id").eq("project_id", projectId).maybeSingle(),
    ]);
    if (benchmarkError) throw benchmarkError;
    if (guideError && !["42P01", "PGRST205"].includes(guideError.code || "")) throw guideError;
    if (actualGuidesError && !["42P01", "PGRST205", "PGRST200"].includes(actualGuidesError.code || "")) throw actualGuidesError;
    if (existingEstimate?.id) return NextResponse.json({ error: "Procjena za ovaj projekt već postoji. Otvori postojeći plan ili zatraži novu verziju kroz uređivanje plana." }, { status: 409 });

    const benchmarkRows = benchmarks || [];
    const guideRows = guides || [];
    const actualGuideRows = actualGuides || [];
    const categories = [...new Set(benchmarkRows.map((row: any) => String(row.category)))];
    const durationNorms = guideRows.map((row: any) => ({
      category: row.category, unit: row.unit, region: row.region,
      units_per_workday_min: Number(row.units_per_workday_min),
      units_per_workday_max: Number(row.units_per_workday_max),
      setup_days_min: Number(row.setup_days_min), setup_days_max: Number(row.setup_days_max),
      sequence_group: Number(row.sequence_group),
      waiting_days_min: Number(row.waiting_days_min), waiting_days_max: Number(row.waiting_days_max),
      confidence: row.confidence, sample_count: Number(row.sample_count || 0), methodology: row.methodology,
    }));
    const input = {
      project: {
        title: cleanText(project.title, 120), property_type: cleanText(project.property_type, 80),
        city: cleanText(project.city, 100), area_m2: Number(project.area_m2),
        budget_eur: project.budget_eur === null ? null : Number(project.budget_eur),
        description: cleanText(project.description, 3000),
      },
      available_price_categories: categories,
      duration_norms: durationNorms,
      observed_completed_phase_norms: actualGuideRows.map((row: any) => ({
        phase: row.phase, category: row.category, unit: row.unit, sample_count: Number(row.sample_count),
        units_per_workday_p25: Number(row.units_per_workday_p25),
        units_per_workday_median: Number(row.units_per_workday_median),
        units_per_workday_p75: Number(row.units_per_workday_p75),
        actual_cost_per_unit_p25: Number(row.actual_cost_per_unit_p25),
        actual_cost_per_unit_median: Number(row.actual_cost_per_unit_median),
        actual_cost_per_unit_p75: Number(row.actual_cost_per_unit_p75),
        actual_days_median: Number(row.actual_days_median),
        note: "Opted-in, client-reported completed-project phase data; minimum five distinct projects; VAT/scope may differ."
      })),
    };

    const gatewayEnabled = Boolean(process.env.AI_GATEWAY_API_KEY);
    const model = process.env.OPENAI_MODEL || (gatewayEnabled ? "openai/gpt-6-astra" : "gpt-4o-mini");
    const aiResponse = await fetch(gatewayEnabled ? "https://ai-gateway.vercel.sh/v1/responses" : "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${aiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 5000,
        input: [
          {
            role: "system",
            content: "Ti si stručni planer renovacija za hrvatsko tržište. Vrati realističan, konzervativan i praktičan fazni plan na hrvatskom jeziku. Ne izmišljaj cijene ni tržišne činjenice. Kategorija zadatka mora biti jedna od dostupnih kategorija ili najbliža stvarnom opisu; jedinične cijene nikad ne generiraš. Količine koristi samo kada se mogu razumno izvesti iz površine projekta; za nepoznate količine koristi 1 kom i to jasno navedi u rationale. Trajanje procijeni kao radne dane ekipe, uzimajući u obzir vrstu prostora, kvadraturu, pripremu i tehnološke pauze. Grupiraj u najviše 8 faza u pravilnom redoslijedu; poslovi različitih struka mogu biti paralelni samo kada je to tehnički razumno. Ako su dostupni podaci o stvarno završenim fazama iz najmanje pet projekata, koristi ih kao važniji orijentir trajanja od planskih pretpostavki i navedi nesigurnost. Ne koristi povijesne troškove kao novu tržišnu cijenu jer PDV i opseg mogu biti različiti. Ne obećavaj rok. Ako opis nije dovoljan, navedi pretpostavke i rizike. Output mora odgovarati JSON shemi.",
          },
          { role: "user", content: JSON.stringify(input) },
        ],
        text: { format: { type: "json_schema", name: "renova_project_plan", strict: true, schema } },
      }),
      signal: AbortSignal.timeout(45000),
    });
    const aiPayload: any = await aiResponse.json().catch(() => ({}));
    if (!aiResponse.ok) {
      console.error("RENOVA estimate AI request failed", aiResponse.status, aiPayload?.error?.code || aiPayload?.error?.type || "unknown");
      return NextResponse.json({ error: "AI trenutačno nije mogao izraditi plan. Pokušaj ponovno kasnije." }, { status: 502 });
    }
    if (aiPayload.status !== "completed") return NextResponse.json({ error: "AI nije dovršio procjenu. Pokušaj ponovno." }, { status: 502 });
    const outputText = (aiPayload.output || []).flatMap((item: any) => item.type === "message" ? (item.content || []).filter((part: any) => part.type === "output_text").map((part: any) => part.text) : []).join("");
    if (!outputText) return NextResponse.json({ error: "AI nije vratio čitljiv plan." }, { status: 502 });
    const generated = JSON.parse(outputText);
    if (!Array.isArray(generated.phases) || generated.phases.length < 1 || generated.phases.length > 8) throw new Error("AI plan nema valjane faze.");

    const today = new Date();
    const phaseRows: any[] = [];
    const taskRows: any[] = [];
    const sourceMap = new Map<string, any>();
    let totalMin = 0, totalMax = 0, hasUnknownCost = false;
    let elapsedWorkMin = 0, elapsedWorkMax = 0, elapsedWaitMin = 0, elapsedWaitMax = 0;
    const sortedPhases = [...generated.phases].sort((a: any, b: any) => Number(a.sequence) - Number(b.sequence)).slice(0, 8);
    for (let phaseIndex = 0; phaseIndex < sortedPhases.length; phaseIndex++) {
      const phase = sortedPhases[phaseIndex];
      if (!Array.isArray(phase.tasks) || phase.tasks.length < 1) continue;
      const safeTasks: any[] = [];
      const sequenceBuckets = new Map<number, { workMin: number; workMax: number; waitMin: number; waitMax: number }>();
      let phaseWorkMin = 0, phaseWorkMax = 0, phaseWaitMin = 0, phaseWaitMax = 0;
      for (const raw of phase.tasks.slice(0, 8)) {
        const title = cleanText(raw.title, 140);
        const category = cleanText(raw.category, 100);
        const unit = cleanText(raw.unit, 20);
        const quantity = Number(raw.quantity);
        if (title.length < 3 || !category || !unit || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) continue;
        const actualNorm = actualGuideRows.find((g: any) =>
          g.category.toLocaleLowerCase("hr") === category.toLocaleLowerCase("hr") &&
          g.unit === unit && g.city === project.city && g.property_type === project.property_type && g.area_band === projectAreaBand && Number(g.sample_count) >= 5
        );
        const planningNorm = durationNorms.find((g: any) => g.category.toLocaleLowerCase("hr") === category.toLocaleLowerCase("hr") && g.unit === unit && g.region === project.city)
          || durationNorms.find((g: any) => g.category.toLocaleLowerCase("hr") === category.toLocaleLowerCase("hr") && g.unit === unit && g.region === "Hrvatska");
        const norm = actualNorm ? {
          units_per_workday_min: Number(actualNorm.units_per_workday_p25),
          units_per_workday_max: Number(actualNorm.units_per_workday_p75),
          setup_days_min: 0, setup_days_max: 0, waiting_days_min: 0, waiting_days_max: 0,
          confidence: "medium", sample_count: Number(actualNorm.sample_count), source: "completed_project_samples",
        } : planningNorm ? { ...planningNorm, source: "planning_guide" } : null;
        const normWorkMin = norm ? Math.max(1, Math.ceil(Number(norm.setup_days_min) + quantity / Math.max(0.1, Number(norm.units_per_workday_max)))) : Number(raw.work_days_min) || 1;
        const normWorkMax = norm ? Math.max(normWorkMin, Math.ceil(Number(norm.setup_days_max) + quantity / Math.max(0.1, Number(norm.units_per_workday_min)))) : Number(raw.work_days_max) || normWorkMin;
        const workMin = Math.max(1, Math.min(365, Math.round(normWorkMin)));
        const workMax = Math.max(workMin, Math.min(365, Math.round(normWorkMax)));
        const waitMin = Math.max(0, Math.min(180, Math.round(norm ? Number(norm.waiting_days_min) : Number(raw.waiting_days_min) || 0)));
        const waitMax = Math.max(waitMin, Math.min(180, Math.round(norm ? Number(norm.waiting_days_max) : Number(raw.waiting_days_max) || waitMin)));
        const candidates = benchmarkRows.filter((row: any) =>
          String(row.category).toLocaleLowerCase("hr") === category.toLocaleLowerCase("hr") &&
          row.unit === unit && (row.region === project.city || row.region === "Hrvatska")
        );
        const localCandidates = candidates.filter((row: any) => row.region === project.city);
        const selectedBenchmarks = (localCandidates.length ? localCandidates : candidates.filter((row: any) => row.region === "Hrvatska")).slice(0, 4);
        let costMin: number | null = null, costMax: number | null = null;
        if (selectedBenchmarks.length) {
          const perUnitMin = Math.min(...selectedBenchmarks.map((row: any) => Number(row.price_min_eur)));
          const perUnitMax = Math.max(...selectedBenchmarks.map((row: any) => Number(row.price_max_eur)));
          costMin = round(perUnitMin * quantity);
          costMax = selectedBenchmarks.some((row: any) => row.price_is_floor === true) ? null : round(perUnitMax * quantity);
          selectedBenchmarks.forEach((row: any) => sourceMap.set(row.id, {
            id: row.id, category: row.category, item_name: row.item_name, unit: row.unit,
            region: row.region, scope: row.scope, includes: row.includes, excludes: row.excludes,
            source_name: row.source_name, source_url: row.source_url,
            observed_on: row.observed_on, confidence: row.confidence, sample_count: row.sample_count, price_is_floor: row.price_is_floor,
          }));
        } else hasUnknownCost = true;
        const taskSequence = Math.max(1, Math.min(8, Math.round(Number(raw.sequence) || 1)));
        const safeTask = {
          title, category, unit, quantity: round(quantity), sequence: taskSequence,
          work_days_min: workMin, work_days_max: workMax,
          waiting_days_min: waitMin, waiting_days_max: waitMax,
          rationale: cleanText(raw.rationale, 400),
          estimated_cost_min_eur: costMin, estimated_cost_max_eur: costMax,
          price_basis: selectedBenchmarks.length ? (localCandidates.length ? "local_benchmark" : "national_reference") : "unavailable",
          duration_confidence: norm?.confidence || "low",
          duration_source: norm?.source || "ai_assumption",
          duration_sample_count: Number(norm?.sample_count || 0),
          actual_phase_reference: actualNorm ? {
            cost_per_unit_p25: Number(actualNorm.actual_cost_per_unit_p25),
            cost_per_unit_median: Number(actualNorm.actual_cost_per_unit_median),
            cost_per_unit_p75: Number(actualNorm.actual_cost_per_unit_p75),
            sample_count: Number(actualNorm.sample_count),
            source: "client_reported_completed_projects",
            caveat: "Historical client-reported costs; VAT and exact scope may differ. Shown separately and not mixed into current benchmark estimate.",
          } : null,
        };
        safeTasks.push(safeTask);
        const bucket = sequenceBuckets.get(taskSequence) || { workMin: 0, workMax: 0, waitMin: 0, waitMax: 0 };
        bucket.workMin = Math.max(bucket.workMin, workMin);
        bucket.workMax = Math.max(bucket.workMax, workMax);
        bucket.waitMin = Math.max(bucket.waitMin, waitMin);
        bucket.waitMax = Math.max(bucket.waitMax, waitMax);
        sequenceBuckets.set(taskSequence, bucket);
      }
      if (!safeTasks.length) continue;
      const orderedBuckets = [...sequenceBuckets.entries()].sort((a, b) => a[0] - b[0]);
      phaseWorkMin = orderedBuckets.reduce((sum, [, bucket]) => sum + bucket.workMin, 0);
      phaseWorkMax = orderedBuckets.reduce((sum, [, bucket]) => sum + bucket.workMax, 0);
      phaseWaitMin = orderedBuckets.reduce((sum, [, bucket]) => sum + bucket.waitMin, 0);
      phaseWaitMax = orderedBuckets.reduce((sum, [, bucket]) => sum + bucket.waitMax, 0);
      const phaseCostMin = safeTasks.every((t: any) => t.estimated_cost_min_eur !== null)
        ? round(safeTasks.reduce((sum: number, item: any) => sum + Number(item.estimated_cost_min_eur), 0)) : null;
      const phaseCostMax = safeTasks.every((t: any) => t.estimated_cost_max_eur !== null)
        ? round(safeTasks.reduce((sum: number, item: any) => sum + Number(item.estimated_cost_max_eur), 0)) : null;
      if (phaseCostMin !== null && phaseCostMax !== null) { totalMin += phaseCostMin; totalMax += phaseCostMax; }
      else hasUnknownCost = true;
      const phaseStartOffset = elapsedWorkMin + elapsedWaitMin;
      const phaseEndOffset = elapsedWorkMax + elapsedWaitMax + phaseWorkMax + phaseWaitMax;
      const phaseObject = {
        title: cleanText(phase.title, 100) || `Faza ${phaseIndex + 1}`,
        sequence: phaseIndex + 1,
        work_days_min: phaseWorkMin, work_days_max: phaseWorkMax,
        waiting_days_min: phaseWaitMin, waiting_days_max: phaseWaitMax,
        calendar_start_min: phaseStartOffset, calendar_end_max: phaseEndOffset,
        estimated_cost_min_eur: phaseCostMin, estimated_cost_max_eur: phaseCostMax,
        tasks: safeTasks,
      };
      phaseRows.push(phaseObject);
      for (const task of safeTasks) {
        const preceding = orderedBuckets.filter(([sequence]) => sequence < task.sequence).reduce((sum, [, bucket]) => sum + bucket.workMax + bucket.waitMax, 0);
        const startOffset = phaseStartOffset + preceding;
        const endOffset = startOffset + task.work_days_max + task.waiting_days_max;
        taskRows.push({
          project_id: projectId, created_by: user.id,
          phase: phaseObject.title, title: task.title, weight: Math.max(1, Math.min(5, task.work_days_max)),
          planned_start: addDays(today, startOffset), planned_end: addDays(today, endOffset),
          estimated_cost_eur: task.estimated_cost_max_eur ?? 0,
          estimate_category: task.category, estimate_unit: task.unit, estimate_quantity: task.quantity,
          estimated_cost_min_eur: task.estimated_cost_min_eur, estimated_cost_max_eur: task.estimated_cost_max_eur,
          estimated_work_days_min: task.work_days_min, estimated_work_days_max: task.work_days_max,
          waiting_min_days: task.waiting_days_min, waiting_max_days: task.waiting_days_max,
        });
      }
      elapsedWorkMin += phaseWorkMin; elapsedWorkMax += phaseWorkMax;
      elapsedWaitMin += phaseWaitMin; elapsedWaitMax += phaseWaitMax;
    }
    if (!phaseRows.length || !taskRows.length) return NextResponse.json({ error: "Nije moguće izraditi dovoljno detaljan plan iz unesenih podataka." }, { status: 422 });

    const totalWorkMin = elapsedWorkMin, totalWorkMax = elapsedWorkMax;
    const totalWaitMin = elapsedWaitMin, totalWaitMax = elapsedWaitMax;
    const calendarMin = Math.ceil((totalWorkMin + totalWaitMin) * 7 / 5);
    const calendarMax = Math.ceil((totalWorkMax + totalWaitMax) * 7 / 5);
    const sourceList = [...sourceMap.values()];
    const priceConfidence = sourceList.length >= 5 && !hasUnknownCost ? "medium" : "low";
    const snapshot = {
      project: input.project,
      model: aiPayload.model || model,
      generated_summary: cleanText(generated.summary, 1000),
      price_data_as_of: new Date().toISOString(),
      duration_method: "AI task decomposition + RENOVA duration guides, upgraded by opt-in actual phase productivity cohorts (minimum five completed projects) when available.",
      observed_phase_samples: actualGuideRows.length,
    };

    const { data: estimate, error: saveError } = await admin.from("project_estimates").insert({
      project_id: projectId, created_by: user.id,
      model: snapshot.model, generation_method: "openai_structured",
      estimated_cost_min_eur: hasUnknownCost ? null : round(totalMin),
      estimated_cost_max_eur: hasUnknownCost ? null : round(totalMax),
      estimated_work_days_min: totalWorkMin, estimated_work_days_max: totalWorkMax,
      estimated_calendar_days_min: calendarMin, estimated_calendar_days_max: calendarMax,
      confidence: priceConfidence,
      assumptions: Array.isArray(generated.assumptions) ? generated.assumptions.map((v: unknown) => cleanText(v, 300)).filter(Boolean).slice(0, 20) : [],
      exclusions: Array.isArray(generated.exclusions) ? generated.exclusions.map((v: unknown) => cleanText(v, 300)).filter(Boolean).slice(0, 20) : [],
      phases: phaseRows, price_sources: sourceList, input_snapshot: snapshot,
    }).select("id").single();
    if (saveError) throw saveError;

    const { data: existingTasks, error: existingTasksError } = await admin.from("project_tasks").select("id").eq("project_id", projectId).limit(1);
    if (existingTasksError) throw existingTasksError;
    if (!existingTasks?.length) {
      const { error: tasksError } = await admin.from("project_tasks").insert(taskRows);
      if (tasksError) {
        await admin.from("project_estimates").delete().eq("id", estimate.id);
        throw tasksError;
      }
    }

    return NextResponse.json({
      ok: true, estimateId: estimate.id, generationMethod: "openai_structured",
      phaseCount: phaseRows.length, taskCount: taskRows.length,
      estimatedCostMinEur: hasUnknownCost ? null : round(totalMin),
      estimatedCostMaxEur: hasUnknownCost ? null : round(totalMax),
      estimatedCalendarDaysMin: calendarMin, estimatedCalendarDaysMax: calendarMax,
      warning: hasUnknownCost ? "Neke faze nemaju odgovarajući lokalni ili nacionalni cjenovni zapis. Ukupni trošak nije prikazan kao potpuna procjena." : null,
    }, { status: 201 });
  } catch (error) {
    console.error("RENOVA AI project estimate failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ne mogu izraditi procjenu." }, { status: 500 });
  }
}
