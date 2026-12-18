"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkIsAdmin } from "@/app/actions/auth";
import {
  getFirebaseServiceAccount,
  sendFcmNotificationsBatch,
} from "@/lib/firebase-fcm";

export interface PushCampaignRecord {
  id: string;
  title: string;
  body: string;
  target_url: string;
  image_url?: string;
  sent_count: number;
  failed_count: number;
  created_at: string;
}

export interface PushDashboardData {
  configured: boolean;
  projectId?: string;
  activeDevicesCount: number;
  tableReady: boolean;
  campaigns: PushCampaignRecord[];
}

const sendPromoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Escribe un título de al menos 3 caracteres")
    .max(80, "El título es demasiado largo (máximo 80 caracteres)"),
  body: z
    .string()
    .trim()
    .min(5, "Escribe un mensaje de al menos 5 caracteres")
    .max(240, "El mensaje es demasiado largo (máximo 240 caracteres)"),
  targetUrl: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.startsWith("/") ? val : "/")),
  imageUrl: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || val.startsWith("https://") || val.startsWith("http://"),
      "La URL de imagen debe empezar con https://"
    ),
});

export type SendPromoInput = z.infer<typeof sendPromoSchema>;

export async function getPushDashboardDataAction(): Promise<PushDashboardData> {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) {
    return {
      configured: false,
      activeDevicesCount: 0,
      tableReady: false,
      campaigns: [],
    };
  }

  const creds = getFirebaseServiceAccount();
  const supabase = createAdminClient();

  if (!supabase) {
    return {
      configured: Boolean(creds),
      projectId: creds?.project_id,
      activeDevicesCount: 0,
      tableReady: false,
      campaigns: [],
    };
  }

  let activeDevicesCount = 0;
  let tableReady = true;
  let campaigns: PushCampaignRecord[] = [];

  const { count, error: countErr } = await supabase
    .from("push_tokens")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true);

  if (countErr) {
    tableReady = false;
  } else {
    activeDevicesCount = count || 0;
  }

  const { data: campData } = await supabase
    .from("push_campaigns")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  if (campData) {
    campaigns = campData.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      body: String(row.body),
      target_url: String(row.target_url || "/"),
      image_url: row.image_url ? String(row.image_url) : undefined,
      sent_count: Number(row.sent_count) || 0,
      failed_count: Number(row.failed_count) || 0,
      created_at: String(row.created_at),
    }));
  }

  return {
    configured: Boolean(creds),
    projectId: creds?.project_id,
    activeDevicesCount,
    tableReady,
    campaigns,
  };
}

export async function sendPromoNotificationAction(input: SendPromoInput): Promise<{
  success: boolean;
  sentCount?: number;
  failedCount?: number;
  error?: string;
}> {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) {
    return { success: false, error: "No tienes permisos de administrador." };
  }

  const parsed = sendPromoSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Verifica los campos de la notificación.",
    };
  }

  const supabase = createAdminClient();
  if (!supabase) {
    return { success: false, error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." };
  }

  const { data: tokenRows, error: tokenError } = await supabase
    .from("push_tokens")
    .select("token")
    .eq("is_active", true);

  if (tokenError) {
    return {
      success: false,
      error:
        "Aún no has creado las tablas de notificaciones en Supabase (ejecuta migration_add_push_notifications.sql).",
    };
  }

  const tokens = (tokenRows || []).map((r) => String(r.token)).filter(Boolean);
  if (tokens.length === 0) {
    return {
      success: false,
      error:
        "Todavía no hay celulares registrados con notificaciones activas. Abre la nueva APK en un celular y acepta los avisos primero.",
    };
  }

  const result = await sendFcmNotificationsBatch(tokens, {
    title: parsed.data.title,
    body: parsed.data.body,
    targetUrl: parsed.data.targetUrl,
    imageUrl: parsed.data.imageUrl || undefined,
  });

  // Desactivar tokens vencidos o desinstalados
  if (result.invalidTokens.length > 0) {
    await supabase
      .from("push_tokens")
      .update({ is_active: false })
      .in("token", result.invalidTokens);
  }

  if (result.error && result.sentCount === 0) {
    return { success: false, error: result.error };
  }

  await supabase.from("push_campaigns").insert({
    title: parsed.data.title,
    body: parsed.data.body,
    target_url: parsed.data.targetUrl,
    image_url: parsed.data.imageUrl || null,
    sent_count: result.sentCount,
    failed_count: result.failedCount,
  });

  revalidatePath("/admin/notificaciones");

  return {
    success: true,
    sentCount: result.sentCount,
    failedCount: result.failedCount,
  };
}
