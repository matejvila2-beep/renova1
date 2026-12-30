import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 30;

type WorkItem = { name: string; quantity: number; unit: string; unitPrice: number; category: string; vatRate: number; priceIncludesVat: boolean };

export async function POST(request: Request) {
  if (process.env.RENOVA_AI_ENABLED !== "true") {
    return NextResponse.json({ error: "AI pomoćnik još nije aktiviran." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  let quotaReservation: { userId: string; requestId: string; admin: any } | null = null;
  const releaseQuota = async () => {
    if (!quotaReservation) return;
    const reservation = quotaReservation;
    quotaReservation = null;
    const { error } = await reservation.admin.rpc("release_renova_ai_quota", {
      p_user_id: reservation.userId,
      p_request_id: reservation.requestId,
    });
    if (error) console.error("RENOVA AI quota release failed", error.message);
  };

  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Prijavi se za korištenje AI pomoćnika." }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const gatewayKey = process.env.AI_GATEWAY_API_KEY;
    if (!supabaseUrl || !anonKey || !gatewayKey) {
      return NextResponse.json({ error: "AI pomoćnik trenutačno nije potpuno konfiguriran." }, { status: 503 });
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || profile?.role !== "contractor") {
      return NextResponse.json({ error: "AI sastavljanje ponuda dostupno je samo prijavljenim izvođačima." }, { status: 403 });
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 64 * 1024) {
      return NextResponse.json({ error: "Podaci ponude su preveliki." }, { status: 413 });
    }
    const payload = await request.json().catch(() => null);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json({ error: "Podaci ponude nisu valjani." }, { status: 400 });
    }
    const project = payload?.project || {};
    const contractor = payload?.contractor || {};
    const items = payload?.items;
    if (!Array.isArray(items) || items.length < 1 || items.length > 12) {
      return NextResponse.json({ error: "Dodaj od 1 do 12 stavki radova." }, { status: 400 });
    }
    const cleanItems: WorkItem[] = [];
    for (const raw of items) {
      const name = String(raw?.name || "").trim().slice(0, 70);
      const unit = String(raw?.unit || "").trim().slice(0, 8);
      const quantity = Number(raw?.quantity);
      const unitPrice = Number(raw?.unitPrice);
      if (!name || !unit || !Number.isFinite(quantity) || quantity <= 0 ||
          !Number.isFinite(unitPrice) || unitPrice < 0 || quantity > 100000 || unitPrice > 10000000) {
        return NextResponse.json({ error: "Provjeri naziv, količinu, jedinicu i cijenu svake stavke." }, { status: 400 });
      }
      const category = ["radovi", "materijal", "oprema", "prijevoz", "ostalo"].includes(String(raw?.category)) ? String(raw.category) : "radovi";
      const vatRate = [0, 5, 13, 25].includes(Number(raw?.vatRate)) ? Number(raw.vatRate) : 25;
      const priceIncludesVat = raw?.priceIncludesVat !== false;
      cleanItems.push({ name, unit, quantity, unitPrice, category, vatRate, priceIncludesVat });
    }

    const safeProject = {
      title: String(project.title || "Projekt renovacije").slice(0, 140),
      property_type: String(project.property_type || "").slice(0, 80),
      city: String(project.city || "").slice(0, 100),
      area_m2: Number(project.area_m2) || null,
      description: String(project.description || "").slice(0, 1800),
    };
    const safeContractor = {
      company_name: String(contractor.company_name || "").slice(0, 120),
      description: String(contractor.description || "").slice(0, 600),
      services: String(contractor.services || "").slice(0, 400),
    };

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      return NextResponse.json({ error: "AI pomoćnik trenutačno nije potpuno konfiguriran." }, { status: 503 });
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }) as any;
    const requestId = randomUUID();
    const { data: quotaAllowed, error: quotaError } = await admin.rpc("reserve_renova_ai_quota", {
      p_user_id: user.id,
      p_feature: "quote",
      p_request_id: requestId,
    });
    if (quotaError) {
      console.error("RENOVA AI quote quota reservation failed", quotaError.message);
      return NextResponse.json({ error: "AI pomoćnik trenutačno nije dostupan. Pokušaj ponovno." }, { status: 503 });
    }
    if (!quotaAllowed) {
      return NextResponse.json({ error: "Dosegnuo si dnevno ograničenje od 20 AI sastavljanja ponuda. Pokušaj ponovno sutra." }, { status: 429 });
    }
    quotaReservation = { userId: user.id, requestId, admin };

    const prompt = `Ti si stručni asistent hrvatske platforme RENOVA koji pomaže izvođačima sastaviti jasne i profesionalne ponude za renovaciju. Piši isključivo na hrvatskom jeziku, prirodno i poslovno.

Podaci projekta (ne izmišljaj ništa):
${JSON.stringify(safeProject)}
Podaci izvođača:
${JSON.stringify(safeContractor)}
Stavke i cijene koje je unio izvođač:
${JSON.stringify(cleanItems)}

Sastavi profesionalni opis ponude spreman za slanje klijentu. Uključi kratak uvod, opseg radova kao preglednu listu, količine/jedinice i jedinične cijene iz unosa, te završnu napomenu. Uz svaku stavku navedi vrstu (rad/materijal/oprema/prijevoz/ostalo), stopu PDV-a i je li PDV uključen, točno prema unesenim podacima. Ne mijenjaj, ne procjenjuj i ne izmišljaj cijene, količine, materijale, rokove, jamstva, PDV ili uvjete plaćanja. Ako neki podatak nije unesen, nemoj ga pretpostaviti. Ne računaj ukupnu cijenu; aplikacija je računa zasebno. Ako su materijali ili rokovi nepoznati, jasno napiši da se dogovaraju s klijentom. Bez Markdown tablica. Maksimalno 1200 znakova.`;

    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${gatewayKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-4.1-mini",
        messages: [
          { role: "system", content: "Precizan si pomoćnik za sastavljanje ponuda. Nikad ne izmišljaj komercijalne uvjete ni podatke." },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 900,
      }),
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("RENOVA quote AI Gateway error", response.status, result?.error?.message || "unknown");
      await releaseQuota();
      return NextResponse.json({ error: "AI trenutačno ne može sastaviti ponudu. Pokušaj ponovno." }, { status: 502 });
    }
    const content = result?.choices?.[0]?.message?.content;
    const text = typeof content === "string" ? content.trim().slice(0, 1200) : "";
    if (!text) {
      await releaseQuota();
      return NextResponse.json({ error: "AI nije vratio tekst ponude. Pokušaj ponovno." }, { status: 502 });
    }
    if (quotaReservation) {
      const reservation = quotaReservation;
      const { error } = await reservation.admin.rpc("finalize_renova_ai_quota", {
        p_user_id: reservation.userId,
        p_request_id: reservation.requestId,
      });
      if (error) console.error("RENOVA quote AI quota finalization failed", error.message);
      else quotaReservation = null;
    }
    return NextResponse.json({ description: text });
  } catch (error) {
    await releaseQuota();
    console.error("RENOVA quote assistant failed", error);
    return NextResponse.json({ error: "Dogodila se greška pri sastavljanju ponude." }, { status: 500 });
  }
}
