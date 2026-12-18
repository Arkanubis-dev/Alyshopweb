"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBetaTesterSignupEmails } from "@/lib/email";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";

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

  const emailSent = alreadyRegistered
    ? true
    : await sendBetaTesterSignupEmails({
        name: data.name,
        email: data.email,
        phone: data.phone || undefined,
        deviceNote: data.deviceNote || undefined,
      });

  return {
    success: true,
    alreadyRegistered,
    emailSent,
  };
}
