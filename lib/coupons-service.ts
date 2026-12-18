import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Server-only helper (not exposed as a Server Action) to increment coupon usage
 * when a validated checkout order succeeds.
 */
export async function incrementCouponUsageInternal(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return;

  try {
    const supabase = createAdminClient();
    if (supabase) {
      const { data } = await supabase
        .from("coupons")
        .select("id, used_count")
        .eq("code", cleanCode)
        .maybeSingle();

      if (data) {
        await supabase
          .from("coupons")
          .update({ used_count: (Number(data.used_count) || 0) + 1 })
          .eq("id", data.id);
      }
    }
  } catch {
    // No bloquear pedido si falla el incremento
  }
}
