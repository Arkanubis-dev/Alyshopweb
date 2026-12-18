"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBetaTesterSignupEmails } from "@/lib/email";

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

interface StoredBetaTester {
  name: string;
  email: string;
  phone?: string;
  deviceNote?: string;
  registeredAt: string;
}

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
  let alreadyRegistered = false;

  // Guardar lista persistente en Supabase settings (key: beta_testers_registry)
  try {
    const admin = createAdminClient();
    if (admin) {
      const { data: existingRow } = await admin
        .from("settings")
        .select("value")
        .eq("key", "beta_testers_registry")
        .maybeSingle();

      const currentList: StoredBetaTester[] = Array.isArray(
        (existingRow?.value as { testers?: StoredBetaTester[] } | null)?.testers
      )
        ? ((existingRow?.value as { testers: StoredBetaTester[] }).testers)
        : [];

      const exists = currentList.some(
        (t) => t.email.toLowerCase() === data.email.toLowerCase()
      );

      if (exists) {
        alreadyRegistered = true;
      } else {
        const updatedList: StoredBetaTester[] = [
          {
            name: data.name,
            email: data.email,
            ...(data.phone ? { phone: data.phone } : {}),
            ...(data.deviceNote ? { deviceNote: data.deviceNote } : {}),
            registeredAt: new Date().toISOString(),
          },
          ...currentList,
        ].slice(0, 500);

        await admin.from("settings").upsert(
          {
            key: "beta_testers_registry",
            value: { testers: updatedList },
          },
          { onConflict: "key" }
        );
      }
    }
  } catch (err) {
    console.warn("No se pudo guardar beta tester en settings:", err);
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
