import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_ROOM_TYPES = new Set(["Dnevni boravak", "Kuhinja", "Kupaonica", "Spavaća soba", "Hodnik", "Blagovaonica", "Radna soba", "Cijeli stan / kuća", "Vanjski prostor"]);
const ALLOWED_STYLES = new Set(["Moderni", "Skandinavski", "Japandi", "Mediteranski", "Industrijski", "Minimalistički", "Klasični", "Rustikalni"]);

// Configuration readiness only. Never checks eligibility, reserves quota or contacts the AI provider.
export function GET() {
  const available = process.env.RENOVA_AI_ENABLED === "true" && Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() &&
    process.env.AI_GATEWAY_API_KEY?.trim() &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SERVICE_ROLE_KEY?.trim())
  );
  return NextResponse.json({ available }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (process.env.RENOVA_AI_ENABLED !== "true") {
    return NextResponse.json({ error: "AI Studio još nije aktiviran na RENOVA platformi." }, { status: 503 });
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
    if (!token) return NextResponse.json({ error: "Prijavi se za korištenje AI Studija." }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const gatewayKey = process.env.AI_GATEWAY_API_KEY;
    if (!supabaseUrl || !anonKey || !gatewayKey) {
      return NextResponse.json({ error: "AI Studio trenutačno nije potpuno konfiguriran." }, { status: 503 });
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Sesija je istekla. Prijavi se ponovno." }, { status: 401 });

    // Image generation is a paid feature: free accounts and trialing subscriptions are not eligible.
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      return NextResponse.json({ error: "AI Studio trenutačno nije potpuno konfiguriran." }, { status: 503 });
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }) as any;
    const { data: subscription, error: subscriptionError } = await admin
      .from("contractor_subscriptions")
      .select("plan,status")
      .eq("contractor_id", user.id)
      .maybeSingle();
    if (subscriptionError) {
      console.error("RENOVA AI paid access check failed", subscriptionError.message);
      return NextResponse.json({ error: "Ne mogu provjeriti tvoj RENOVA paket. Pokušaj ponovno." }, { status: 503 });
    }
    const paidPlan = ["start", "pro", "business"].includes(subscription?.plan || "");
    if (!paidPlan || subscription?.status !== "active") {
      return NextResponse.json({
        error: "AI generiranje slika dostupno je uz aktivan plaćeni RENOVA paket. Besplatni paket i probno razdoblje ne uključuju generiranje slika.",
        code: "upgrade_required",
      }, { status: 403 });
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_IMAGE_BYTES + 128 * 1024) {
      return NextResponse.json({ error: "Fotografija i podaci prelaze dopuštenu veličinu zahtjeva." }, { status: 413 });
    }

    const form = await request.formData();
    const image = form.get("image");
    const description = String(form.get("description") || "").trim().slice(0, 1200);
    const requestedStyle = String(form.get("style") || "Moderni").slice(0, 80);
    const style = ALLOWED_STYLES.has(requestedStyle) ? requestedStyle : "Moderni";
    const requestedRoom = String(form.get("roomType") || "Dnevni boravak").slice(0, 80);
    const roomType = ALLOWED_ROOM_TYPES.has(requestedRoom) ? requestedRoom : "Dnevni boravak";
    if (!(image instanceof File)) return NextResponse.json({ error: "Dodaj fotografiju prostora." }, { status: 400 });
    if (!ALLOWED_TYPES.has(image.type)) return NextResponse.json({ error: "Podržani formati su JPG, PNG i WebP." }, { status: 400 });
    if (image.size < 1 || image.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Fotografija mora biti manja od 8 MB." }, { status: 400 });

    const imageBytes = new Uint8Array(await image.slice(0, 12).arrayBuffer());
    const isJpeg = image.type === "image/jpeg" && imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff;
    const isPng = image.type === "image/png" && imageBytes.length >= 8 &&
      imageBytes[0] === 0x89 && imageBytes[1] === 0x50 && imageBytes[2] === 0x4e && imageBytes[3] === 0x47 &&
      imageBytes[4] === 0x0d && imageBytes[5] === 0x0a && imageBytes[6] === 0x1a && imageBytes[7] === 0x0a;
    const isWebp = image.type === "image/webp" && imageBytes.length >= 12 &&
      String.fromCharCode(...imageBytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...imageBytes.slice(8, 12)) === "WEBP";
    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json({ error: "Sadržaj datoteke ne odgovara odabranom formatu slike." }, { status: 400 });
    }

    const requestId = randomUUID();
    const { data: quotaAllowed, error: quotaError } = await admin.rpc("reserve_renova_ai_quota", {
      p_user_id: user.id,
      p_feature: "visualize",
      p_request_id: requestId,
    });
    if (quotaError) {
      console.error("RENOVA AI visualization quota reservation failed", quotaError.message);
      return NextResponse.json({ error: "AI Studio trenutačno nije dostupan. Pokušaj ponovno." }, { status: 503 });
    }
    if (!quotaAllowed) {
      return NextResponse.json({ error: "Dosegnuo si dnevno ograničenje od 5 AI vizualizacija. Pokušaj ponovno sutra." }, { status: 429 });
    }
    quotaReservation = { userId: user.id, requestId, admin };


    const prompt = [
      "Photorealistic interior renovation visualization based on the uploaded source photograph.",
      "Preserve the exact room architecture, dimensions, camera viewpoint, perspective, doors, windows and structural openings.",
      "Change only finishes, colors, lighting, furniture and decor to create a believable renovated version of the same room.",
      `Room type: ${roomType}.`,
      `Design style: ${style}.`,
      roomType === "Cijeli stan / kuća" ? "Create a coherent whole-home concept visible from the uploaded viewpoint; do not invent extra camera angles or combine multiple rooms." : "Keep the visualization focused on the selected room type.",
      description ? `Client brief: ${description}` : "",
      "Professional interior design photography, realistic materials, natural lighting, high detail. No text, no labels, no collage, one single coherent image.",
    ].filter(Boolean).join(" ");

    const body = new FormData();
    body.append("model", "openai/gpt-image-2");
    body.append("prompt", prompt);
    body.append("image", image, image.name || "room-photo");

    const response = await fetch("https://ai-gateway.vercel.sh/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${gatewayKey}` },
      body,
      signal: AbortSignal.timeout(55000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("RENOVA AI Gateway error", response.status, result?.error?.message || result?.message || "unknown");
      await releaseQuota();
      return NextResponse.json({ error: "AI trenutačno ne može izraditi vizualizaciju. Pokušaj ponovno za koju minutu." }, { status: 502 });
    }
    const encoded = result?.data?.[0]?.b64_json;
    if (!encoded || typeof encoded !== "string") {
      await releaseQuota();
      return NextResponse.json({ error: "AI nije vratio gotovu sliku. Pokušaj s drugom fotografijom." }, { status: 502 });
    }
    if (quotaReservation) {
      const reservation = quotaReservation;
      const { error } = await reservation.admin.rpc("finalize_renova_ai_quota", {
        p_user_id: reservation.userId,
        p_request_id: reservation.requestId,
      });
      if (error) console.error("RENOVA AI visualization quota finalization failed", error.message);
      else quotaReservation = null;
    }
    return NextResponse.json({ image: `data:image/png;base64,${encoded}` });
  } catch (error) {
    await releaseQuota();
    console.error("RENOVA AI Studio request failed", error);
    return NextResponse.json({ error: "Dogodila se greška pri izradi vizualizacije." }, { status: 500 });
  }
}
