import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Server-only helper (not exposed as a Server Action) to redeem / increment coupon usage
 * when a validated checkout order succeeds. For single-use coupons (`max_uses = 1` or `is_single_use`),
 * atomically marks `is_active = false`, `used_count = 1`, `redeemed_by_email`, `redeemed_at`, and `redeemed_order_code`.
 */
export async function incrementCouponUsageInternal(
  code: string,
  redeemedByEmail?: string,
  orderCode?: string
): Promise<{ ok: boolean }> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return { ok: false };

  try {
    const supabase = createAdminClient();
    if (!supabase) return { ok: true };

    const { data } = await supabase
      .from("coupons")
      .select("id, used_count, max_uses, is_single_use, is_active")
      .eq("code", cleanCode)
      .maybeSingle();

    if (!data || data.is_active === false) {
      return { ok: false };
    }

    const currentUsed = Number(data.used_count) || 0;
    const isSingle = Boolean(data.is_single_use) || Number(data.max_uses) === 1;

    if (isSingle) {
      if (currentUsed >= 1) return { ok: false };

      const { data: updated } = await supabase
        .from("coupons")
        .update({
          used_count: 1,
          is_active: false,
          redeemed_by_email: redeemedByEmail?.trim().toLowerCase() || null,
          redeemed_at: new Date().toISOString(),
          redeemed_order_code: orderCode || null,
        })
        .eq("id", data.id)
        .eq("is_active", true)
        .eq("used_count", 0)
        .select("id")
        .maybeSingle();

      return { ok: Boolean(updated) };
    }

    const maxUses = data.max_uses != null ? Number(data.max_uses) : null;
    if (maxUses !== null && maxUses > 0 && currentUsed >= maxUses) {
      return { ok: false };
    }

    const nextCount = currentUsed + 1;
    const shouldDeactivate = maxUses !== null && maxUses > 0 && nextCount >= maxUses;

    await supabase
      .from("coupons")
      .update({
        used_count: nextCount,
        ...(shouldDeactivate ? { is_active: false } : {}),
        ...(redeemedByEmail
          ? {
              redeemed_by_email: redeemedByEmail.trim().toLowerCase(),
              redeemed_at: new Date().toISOString(),
              redeemed_order_code: orderCode || null,
            }
          : {}),
      })
      .eq("id", data.id);

    return { ok: true };
  } catch {
    return { ok: true };
  }
}
