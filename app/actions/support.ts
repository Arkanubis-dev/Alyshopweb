"use server";

import { z } from "zod";
import { sendSupportTicketEmails } from "@/lib/email";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";

const SUPPORT_TYPES: Record<string, string> = {
  consulta: "Consulta o solicitud",
  pedido: "Estado de pedido",
  garantia: "Garantía o cambio",
  queja: "Queja o reclamo",
  sugerencia: "Sugerencia",
};

const supportTicketSchema = z.object({
  type: z.enum(["consulta", "pedido", "garantia", "queja", "sugerencia"]),
  name: z
    .string()
    .trim()
    .min(3, "Por favor ingresa tu nombre completo")
    .max(100, "El nombre es demasiado largo"),
  email: z
    .string()
    .trim()
    .email("Ingresa un correo electrónico válido para poder responderte"),
  phone: z
    .string()
    .trim()
    .regex(
      /^[0-9+\s()-]{7,18}$/,
      "Ingresa un número de celular o WhatsApp válido"
    ),
  orderCode: z
    .string()
    .trim()
    .max(30, "Código de pedido demasiado largo")
    .optional()
    .or(z.literal("")),
  subject: z
    .string()
    .trim()
    .min(4, "Escribe un asunto breve para tu solicitud")
    .max(120, "El asunto es demasiado largo"),
  message: z
    .string()
    .trim()
    .min(10, "Cuéntanos más detalles en el mensaje (mínimo 10 caracteres)")
    .max(2000, "El mensaje no puede superar 2000 caracteres"),
  website: z.string().optional().or(z.literal("")),
});

export type SupportTicketInput = z.infer<typeof supportTicketSchema>;

export async function submitSupportTicketAction(input: SupportTicketInput): Promise<{
  success: boolean;
  ticketId?: string;
  error?: string;
}> {
  const parsed = supportTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Verifica los campos del formulario antes de enviar.",
    };
  }

  // Campo trampa antispam
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return { success: true, ticketId: "TKT-OK" };
  }

  const ip = await getRequestClientIp();
  const allowed = checkRateLimit(`support:${ip}`, 4, 10 * 60 * 1000);
  if (!allowed) {
    return {
      success: false,
      error: "Has enviado varios tickets seguidos. Espera unos minutos antes de enviar otro.",
    };
  }

  const data = parsed.data;
  const ticketId = `TKT-${Date.now().toString().slice(-6)}`;
  const typeLabel = SUPPORT_TYPES[data.type] || "Solicitud";

  const sent = await sendSupportTicketEmails({
    ticketId,
    typeLabel,
    name: data.name,
    email: data.email,
    phone: data.phone,
    orderCode: data.orderCode || undefined,
    subject: data.subject,
    message: data.message,
  });

  if (!sent) {
    return {
      success: false,
      error:
        "No pudimos enviar el correo automático en este momento. Por favor escríbenos directo a admin@alyshopoficial.com o por WhatsApp.",
    };
  }

  return { success: true, ticketId };
}
