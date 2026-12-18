"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { AbandonedCartItemSnapshot, AbandonedCartRecord } from "@/types";
import { processAbandonedCartReminders } from "@/lib/abandoned-carts";
import { checkIsAdmin } from "./auth";

export async function getAbandonedCartsAction(): Promise<{
  carts: AbandonedCartRecord[];
  error?: string;
}> {
  try {
    if (!(await checkIsAdmin())) {
      return { carts: [], error: "Acceso no autorizado." };
    }
    const admin = createAdminClient();
    if (!admin) return { carts: [] };

    const { data, error } = await admin
      .from("abandoned_carts")
      .select("*")
      .gt("subtotal", 0)
      .order("updated_at", { ascending: false })
      .limit(100);

    if (error) {
      return { carts: [], error: error.message };
    }

    const carts: AbandonedCartRecord[] = (data || []).map((row) => ({
      id: String(row.id),
      session_key: String(row.session_key || ""),
      user_id: row.user_id ? String(row.user_id) : undefined,
      customer_email: String(row.customer_email || ""),
      customer_name: row.customer_name ? String(row.customer_name) : undefined,
      items: Array.isArray(row.items)
        ? (row.items as AbandonedCartItemSnapshot[])
        : [],
      subtotal: Number(row.subtotal) || 0,
      reminder_count: Number(row.reminder_count) || 0,
      last_reminded_at: row.last_reminded_at
        ? String(row.last_reminded_at)
        : undefined,
      recovered: Boolean(row.recovered),
      updated_at: String(row.updated_at || new Date().toISOString()),
      created_at: String(row.created_at || new Date().toISOString()),
    }));

    return { carts };
  } catch (err) {
    return {
      carts: [],
      error: err instanceof Error ? err.message : "Error cargando carritos",
    };
  }
}

export async function sendPendingAbandonedRemindersAction() {
  if (!(await checkIsAdmin())) {
    return {
      processed: 0,
      emailsSent: 0,
      pushesSent: 0,
      error: "Acceso no autorizado.",
    };
  }
  const res = await processAbandonedCartReminders({ minIdleMinutes: 30 });
  revalidatePath("/admin/carritos");
  return res;
}

export async function sendSingleCartReminderAction(cartId: string) {
  if (!(await checkIsAdmin())) {
    return {
      processed: 0,
      emailsSent: 0,
      pushesSent: 0,
      error: "Acceso no autorizado.",
    };
  }
  const res = await processAbandonedCartReminders({
    minIdleMinutes: 0,
    singleCartId: cartId,
  });
  revalidatePath("/admin/carritos");
  return res;
}

export async function markAbandonedCartRecoveredAction(
  cartId: string
): Promise<{ success: boolean }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false };
    }
    const admin = createAdminClient();
    if (!admin) return { success: false };
    await admin
      .from("abandoned_carts")
      .update({ recovered: true })
      .eq("id", cartId);
    revalidatePath("/admin/carritos");
    return { success: true };
  } catch {
    return { success: false };
  }
}
