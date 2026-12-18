"use server";

import crypto from "crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBetaTesterSignupEmails } from "@/lib/email";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import { checkIsAdmin, requireAdmin } from "./auth";
import { recordAdminAuditLog } from "@/lib/audit-log";
import { BetaTesterRecord } from "@/types";

const betaTesterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Por favor escribe tu nombre")
    .max(80, "El nombre es demasiado largo"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Ingresa un correo válido (idealmente Gmail para Google Play)"),
  phone: z
    .string()
    .trim()
    .max(20, "Número demasiado largo")
    .optional()
    .or(z.literal("")),
  deviceNote: z
    .string()
    .trim()
    .max(160, "El comentario no puede superar 160 caracteres")
    .optional()
    .or(z.literal("")),
  website: z.string().optional().or(z.literal("")),
});

export type BetaTesterInput = z.infer<typeof betaTesterSchema>;

export async function registerBetaTesterAction(
  input: BetaTesterInput
): Promise<{
  success: boolean;
  alreadyRegistered?: boolean;
  emailSent?: boolean;
  rewardCode?: string;
  error?: string;
}> {
  const parsed = betaTesterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Verifica los datos antes de enviar tu inscripción.",
    };
  }

  // Honeypot antispam
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return { success: true, emailSent: true };
  }

  const data = parsed.data;
  const ip = await getRequestClientIp();
  const ipAllowed = checkRateLimit(`beta-ip:${ip}`, 5, 10 * 60 * 1000);
  const emailAllowed = checkRateLimit(`beta-email:${data.email}`, 3, 30 * 60 * 1000);
  if (!ipAllowed || !emailAllowed) {
    return {
      success: false,
      error: "Has enviado varias solicitudes seguidas. Intenta de nuevo en unos minutos.",
    };
  }

  let alreadyRegistered = false;

  // Guardar en tabla privada dedicada (beta_testers) sin exponer correos en settings públicos
  try {
    const admin = createAdminClient();
    if (admin) {
      const { data: existingRow, error: lookupError } = await admin
        .from("beta_testers")
        .select("id")
        .eq("email", data.email)
        .maybeSingle();

      if (!lookupError) {
        if (existingRow) {
          alreadyRegistered = true;
        } else {
          const { error: insertError } = await admin.from("beta_testers").insert({
            name: data.name,
            email: data.email,
            phone: data.phone || null,
            device_note: data.deviceNote || null,
          });
          if (insertError?.code === "23505") {
            alreadyRegistered = true;
          }
        }
      } else {
        console.warn("Tabla privada beta_testers aún no migrada:", lookupError.message);
      }
    }
  } catch (err) {
    console.warn("No se pudo guardar beta tester en tabla privada:", err);
  }

  let rewardCode: string | undefined;

  if (!alreadyRegistered) {
    // Generar código único de bienvenida (5% OFF uso único) asociado al correo del tester
    const candidateCode = `ALY-BETA-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    try {
      const admin = createAdminClient();
      if (admin) {
        const { error: couponErr } = await admin.from("coupons").insert({
          code: candidateCode,
          description: `Regalo bienvenida Beta Tester (${data.email})`,
          discount_type: "percent",
          discount_value: 5,
          min_order_amount: 0,
          max_uses: 1,
          is_single_use: true,
          intended_email: data.email,
          is_active: true,
        });
        if (!couponErr) {
          rewardCode = candidateCode;
        }
      }
    } catch {
      // No bloquear la inscripción si la creación del cupón falla
    }
  }

  const emailSent = alreadyRegistered
    ? true
    : await sendBetaTesterSignupEmails({
        name: data.name,
        email: data.email,
        phone: data.phone || undefined,
        deviceNote: data.deviceNote || undefined,
        rewardCode,
      });

  revalidatePath("/admin/beta-testers");
  revalidatePath("/admin/cupones");

  return {
    success: true,
    alreadyRegistered,
    emailSent,
    rewardCode,
  };
}

export async function getAllAdminBetaTestersAction(): Promise<{
  testers: BetaTesterRecord[];
  error?: string;
}> {
  await requireAdmin();
  try {
    const admin = createAdminClient();
    if (!admin) return { testers: [] };

    const { data, error } = await admin
      .from("beta_testers")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      return { testers: [], error: error.message };
    }

    const testers: BetaTesterRecord[] = (data || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name || "Beta Tester"),
      email: String(row.email || ""),
      phone: row.phone ? String(row.phone) : undefined,
      device_note: row.device_note ? String(row.device_note) : undefined,
      status:
        row.status === "invitado" || row.status === "activo"
          ? row.status
          : "pendiente",
      notes: row.notes ? String(row.notes) : undefined,
      created_at: String(row.created_at || new Date().toISOString()),
      invited_at: row.invited_at ? String(row.invited_at) : undefined,
    }));

    return { testers };
  } catch (err) {
    return {
      testers: [],
      error: err instanceof Error ? err.message : "Error cargando beta testers",
    };
  }
}

export async function updateBetaTesterStatusAction(
  id: string,
  status: BetaTesterRecord["status"],
  notes?: string
): Promise<{ success: boolean; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const { error } = await admin
    .from("beta_testers")
    .update({
      status,
      notes: notes?.trim() || null,
      invited_at: status === "invitado" ? new Date().toISOString() : undefined,
    })
    .eq("id", id);

  if (error) {
    const needsSql =
      error.message?.includes("status") || error.message?.includes("notes");
    return {
      success: false,
      error: needsSql
        ? "Falta ejecutar supabase/migration_admin_suite.sql en Supabase para guardar estados de invitación."
        : error.message,
    };
  }

  await recordAdminAuditLog({
    action: `Beta Tester marcado como ${status}`,
    entity_type: "beta_tester",
    entity_id: id,
    details: `Estado actualizado a ${status}${notes ? ` (${notes.trim()})` : ""}`,
  });

  revalidatePath("/admin/beta-testers");
  return { success: true };
}

export async function deleteBetaTesterAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const { error } = await admin.from("beta_testers").delete().eq("id", id);
  if (error) return { success: false, error: error.message };

  await recordAdminAuditLog({
    action: "Eliminación de Beta Tester",
    entity_type: "beta_tester",
    entity_id: id,
    details: `Registro ${id} eliminado`,
  });

  revalidatePath("/admin/beta-testers");
  return { success: true };
}
