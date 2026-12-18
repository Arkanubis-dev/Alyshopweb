import { createAdminClient } from "@/lib/supabase/admin";
import { AbandonedCartItemSnapshot, AbandonedCartRecord } from "@/types";
import { sendAbandonedCartReminderEmail } from "@/lib/email";
import { sendFcmNotificationsBatch } from "@/lib/firebase-fcm";
import { formatCOP } from "@/lib/utils";

function mapAbandonedCart(row: Record<string, unknown>): AbandonedCartRecord {
  const items = Array.isArray(row.items)
    ? (row.items as AbandonedCartItemSnapshot[])
    : [];
  return {
    id: String(row.id),
    session_key: String(row.session_key || ""),
    user_id: row.user_id ? String(row.user_id) : undefined,
    customer_email: String(row.customer_email || ""),
    customer_name: row.customer_name ? String(row.customer_name) : undefined,
    items,
    subtotal: Number(row.subtotal) || 0,
    reminder_count: Number(row.reminder_count) || 0,
    last_reminded_at: row.last_reminded_at
      ? String(row.last_reminded_at)
      : undefined,
    recovered: Boolean(row.recovered),
    updated_at: String(row.updated_at || new Date().toISOString()),
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

export async function markCustomerCartRecovered(
  email?: string | null
): Promise<void> {
  if (!email) return;
  try {
    const admin = createAdminClient();
    if (!admin) return;
    await admin
      .from("abandoned_carts")
      .update({ recovered: true })
      .eq("customer_email", email)
      .eq("recovered", false);
  } catch {
    // No bloquear creación de pedido
  }
}

export async function processAbandonedCartReminders({
  minIdleMinutes = 60,
  singleCartId,
}: {
  minIdleMinutes?: number;
  singleCartId?: string;
} = {}): Promise<{
  processed: number;
  emailsSent: number;
  pushesSent: number;
  error?: string;
}> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      processed: 0,
      emailsSent: 0,
      pushesSent: 0,
      error: "Supabase Admin no configurado.",
    };
  }

  let query = admin
    .from("abandoned_carts")
    .select("*")
    .eq("recovered", false)
    .gt("subtotal", 0)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (singleCartId) {
    query = query.eq("id", singleCartId);
  }

  const { data, error } = await query;
  if (error) {
    return { processed: 0, emailsSent: 0, pushesSent: 0, error: error.message };
  }

  const carts = (data || []).map((r) =>
    mapAbandonedCart(r as Record<string, unknown>)
  );

  const now = Date.now();
  const idleMs = minIdleMinutes * 60 * 1000;
  const repeatWaitMs = 24 * 3600 * 1000;

  let processed = 0;
  let emailsSent = 0;
  let pushesSent = 0;

  for (const cart of carts) {
    if (!cart.items || cart.items.length === 0 || !cart.customer_email) continue;

    if (!singleCartId) {
      if (cart.reminder_count >= 2) continue;
      const updatedMs = new Date(cart.updated_at).getTime();
      if (now - updatedMs < idleMs) continue;
      if (cart.reminder_count === 1 && cart.last_reminded_at) {
        const lastRemMs = new Date(cart.last_reminded_at).getTime();
        if (now - lastRemMs < repeatWaitMs) continue;
      }
    }

    processed += 1;

    const emailOk = await sendAbandonedCartReminderEmail({
      email: cart.customer_email,
      name: cart.customer_name,
      items: cart.items,
      subtotal: cart.subtotal,
    });
    if (emailOk) emailsSent += 1;

    // Si también tiene app Android con notificaciones activas, enviarle recordatorio push
    try {
      let tokenQuery = admin
        .from("push_tokens")
        .select("token")
        .eq("is_active", true);

      if (cart.user_id) {
        tokenQuery = tokenQuery.or(
          `user_id.eq.${cart.user_id},email.eq.${cart.customer_email}`
        );
      } else {
        tokenQuery = tokenQuery.eq("email", cart.customer_email);
      }

      const { data: tokenRows } = await tokenQuery;
      const tokens = Array.from(
        new Set(
          (tokenRows || [])
            .map((t) => String(t.token || "").trim())
            .filter(Boolean)
        )
      );

      if (tokens.length > 0) {
        const firstProduct = cart.items[0];
        const pushRes = await sendFcmNotificationsBatch(tokens, {
          title: "¡Tu carrito de Alyshop te espera! 🛍️",
          body: `Dejaste "${firstProduct.name}"${
            cart.items.length > 1 ? ` y ${cart.items.length - 1} más` : ""
          } por ${formatCOP(cart.subtotal)}.`,
          targetUrl: "/carrito",
          imageUrl: firstProduct.image_url,
        });
        pushesSent += pushRes.sentCount;
      }
    } catch {
      // Continuar si push_tokens aún no existe o Firebase falla
    }

    await admin
      .from("abandoned_carts")
      .update({
        reminder_count: cart.reminder_count + 1,
        last_reminded_at: new Date().toISOString(),
      })
      .eq("id", cart.id);
  }

  return { processed, emailsSent, pushesSent };
}
