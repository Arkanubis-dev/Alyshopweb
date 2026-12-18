import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { Customer } from "@/types";
import { registerOrUpdateFallbackCustomerFromOrder } from "@/lib/customers-cache";

/**
 * Server-only helper (not exposed as a public Server Action) to record/update
 * customer summary on checkout or admin manual order creation.
 */
export async function recordOrderCustomerInternal(orderData: {
  id_number?: string;
  name: string;
  email?: string;
  phone: string;
  city?: string;
  neighborhood?: string;
  address?: string;
  total: number;
}): Promise<{ isNew: boolean; customer: Customer }> {
  const cleanPhone = (orderData.phone || "").trim();
  const cleanIdNumber =
    (orderData.id_number || "").trim() ||
    (cleanPhone ? `CC-${cleanPhone}` : `CLI-${Date.now()}`);
  const cleanName = (orderData.name || "").trim() || "Cliente Alyshop";
  const cleanEmail = (orderData.email || "").trim().toLowerCase();
  const cleanCity = (orderData.city || "Bogotá").trim();
  const total = Number(orderData.total || 0);
  const now = new Date().toISOString();

  const fallbackResult = registerOrUpdateFallbackCustomerFromOrder({
    id_number: cleanIdNumber,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    city: cleanCity,
    neighborhood: orderData.neighborhood,
    address: orderData.address,
    total,
  });

  try {
    const supabase = createAdminClient();
    if (supabase) {
      const { data: existing, error: selectErr } = await supabase
        .from("customers")
        .select("*")
        .eq("id_number", cleanIdNumber)
        .maybeSingle();

      if (!selectErr && existing) {
        const updatedCount = (Number(existing.orders_count) || 1) + 1;
        const updatedSpent = (Number(existing.total_spent) || 0) + total;

        const { data: updated } = await supabase
          .from("customers")
          .update({
            name: cleanName || existing.name,
            email: cleanEmail || existing.email,
            phone: cleanPhone || existing.phone,
            city: cleanCity || existing.city,
            neighborhood: orderData.neighborhood?.trim() || existing.neighborhood,
            address: orderData.address?.trim() || existing.address,
            orders_count: updatedCount,
            total_spent: updatedSpent,
            last_order_date: now,
            updated_at: now,
          })
          .eq("id", existing.id)
          .select()
          .single();

        try {
          revalidatePath("/admin/clientes");
        } catch {}
        return { isNew: false, customer: updated || fallbackResult.customer };
      } else if (!selectErr && !existing) {
        const { data: inserted, error: insertError } = await supabase
          .from("customers")
          .insert({
            id_number: cleanIdNumber,
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            city: cleanCity,
            neighborhood: orderData.neighborhood?.trim() || null,
            address: orderData.address?.trim() || null,
            orders_count: 1,
            total_spent: total,
            first_order_date: now,
            last_order_date: now,
            created_at: now,
            updated_at: now,
          })
          .select()
          .single();

        if (!insertError && inserted) {
          try {
            revalidatePath("/admin/clientes");
          } catch {}
          return { isNew: true, customer: inserted };
        }
      }
    }
  } catch (err) {
    console.warn("Supabase recordOrderCustomerInternal warning:", err);
  }

  try {
    revalidatePath("/admin/clientes");
  } catch {}
  return fallbackResult;
}
