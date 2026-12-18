import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ip = await getRequestClientIp();
    const allowed = checkRateLimit(`push-register:${ip}`, 20, 10 * 60 * 1000);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Demasiadas solicitudes. Intenta más tarde." },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      token?: unknown;
      platform?: unknown;
    } | null;

    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const platform =
      typeof body?.platform === "string" && body.platform.trim()
        ? body.platform.trim().slice(0, 30)
        : "android";

    if (!token || token.length < 20 || token.length > 512) {
      return NextResponse.json(
        { success: false, error: "Token de notificación inválido." },
        { status: 400 }
      );
    }

    let userId: string | null = null;
    let userEmail: string | null = null;

    const userClient = await createClient();
    if (userClient) {
      const {
        data: { user },
      } = await userClient.auth.getUser();
      if (user) {
        userId = user.id;
        userEmail = user.email || null;
      }
    }

    const adminSupabase = createAdminClient() || userClient;
    if (!adminSupabase) {
      return NextResponse.json(
        { success: false, error: "Supabase no está configurado." },
        { status: 500 }
      );
    }

    const upsertPayload: {
      token: string;
      platform: string;
      is_active: boolean;
      last_seen_at: string;
      user_id?: string;
      email?: string;
    } = {
      token,
      platform,
      is_active: true,
      last_seen_at: new Date().toISOString(),
    };

    if (userId) upsertPayload.user_id = userId;
    if (userEmail) upsertPayload.email = userEmail;

    const { error } = await adminSupabase
      .from("push_tokens")
      .upsert(upsertPayload, { onConflict: "token" });

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { success: false, error: "Error registrando dispositivo." },
      { status: 500 }
    );
  }
}
