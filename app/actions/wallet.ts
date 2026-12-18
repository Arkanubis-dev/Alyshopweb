"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import {
  getWalletStateForUser,
  redeemWalletCouponForUser,
} from "@/lib/wallet-service";
import { Coupon, CouponDiscountType, UserWalletState } from "@/types";

export async function getMyWalletAction(): Promise<{
  authenticated: boolean;
  email?: string;
  wallet: UserWalletState;
}> {
  const emptyWallet: UserWalletState = { balance: 0, transactions: [] };
  try {
    const supabase = await createClient();
    if (!supabase) return { authenticated: false, wallet: emptyWallet };

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return { authenticated: false, wallet: emptyWallet };
    }

    const wallet = await getWalletStateForUser(user.id);
    return { authenticated: true, email: user.email, wallet };
  } catch {
    return { authenticated: false, wallet: emptyWallet };
  }
}

export async function redeemWalletCodeAction(rawCode: string): Promise<{
  success: boolean;
  amountCredited?: number;
  newBalance?: number;
  error?: string;
}> {
  const supabase = await createClient();
  if (!supabase) {
    return { success: false, error: "Servicio no disponible." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return {
      success: false,
      error:
        "Debes iniciar sesión con tu cuenta de Google para redimir saldo en tu Monedero Virtual.",
    };
  }

  const ip = await getRequestClientIp();
  const allowed = checkRateLimit(
    `wallet-redeem:${user.id}:${ip}`,
    10,
    10 * 60 * 1000
  );
  if (!allowed) {
    return {
      success: false,
      error: "Demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.",
    };
  }

  const res = await redeemWalletCouponForUser({
    code: rawCode,
    userId: user.id,
    email: user.email,
  });

  if (res.success) {
    revalidatePath("/mi-cuenta");
    revalidatePath("/checkout");
    revalidatePath("/admin/cupones");
  }

  return res;
}

/**
 * Universal redemption entrypoint for logged-in customers (from Header Wallet modal or /mi-cuenta):
 * - If code is `wallet_credit`: credits balance directly to user's virtual wallet & invalidates single-use coupon.
 * - If code is `free_shipping`, `percent`, or `fixed`: validates & returns coupon so UI activates it in cart.
 */
export async function redeemStoreCodeAction(rawCode: string): Promise<{
  success: boolean;
  kind?: "wallet" | "cart_coupon";
  amountCredited?: number;
  newBalance?: number;
  coupon?: Coupon;
  error?: string;
}> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleanCode) {
    return { success: false, error: "Ingresa un cupón o código para redimir." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { success: false, error: "Servicio no disponible." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return {
      success: false,
      error:
        "Inicia sesión con Google primero para redimir códigos en tu cuenta.",
    };
  }

  const ip = await getRequestClientIp();
  const allowed = checkRateLimit(
    `store-redeem:${user.id}:${ip}`,
    12,
    10 * 60 * 1000
  );
  if (!allowed) {
    return {
      success: false,
      error: "Demasiados intentos seguidos. Espera unos minutos.",
    };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { success: false, error: "Servidor no configurado." };
  }

  const { data: row, error: lookupErr } = await admin
    .from("coupons")
    .select("*")
    .eq("code", cleanCode)
    .maybeSingle();

  if (lookupErr) {
    return { success: false, error: "Error consultando el código." };
  }

  if (!row) {
    return { success: false, error: "El código no existe o no es válido." };
  }

  if (!row.is_active) {
    return {
      success: false,
      error: row.redeemed_at
        ? "Este cupón ya fue redimido y dejó de ser válido."
        : "Este cupón está desactivado.",
    };
  }

  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return { success: false, error: "Este código ya venció." };
  }

  if (row.max_uses && Number(row.used_count || 0) >= Number(row.max_uses)) {
    return { success: false, error: "Este código ya alcanzó su límite de usos." };
  }

  if (row.discount_type === "wallet_credit") {
    const res = await redeemWalletCouponForUser({
      code: cleanCode,
      userId: user.id,
      email: user.email,
    });
    if (res.success) {
      revalidatePath("/mi-cuenta");
      revalidatePath("/checkout");
      revalidatePath("/admin/cupones");
    }
    return {
      success: res.success,
      kind: "wallet",
      amountCredited: res.amountCredited,
      newBalance: res.newBalance,
      error: res.error,
    };
  }

  const rawType = String(row.discount_type || "percent");
  const discountType: CouponDiscountType =
    rawType === "fixed" || rawType === "free_shipping" ? rawType : "percent";

  const coupon: Coupon = {
    id: String(row.id),
    code: String(row.code).toUpperCase(),
    description: String(row.description || ""),
    discount_type: discountType,
    discount_value: Number(row.discount_value) || 0,
    min_order_amount: Number(row.min_order_amount) || 0,
    max_discount_amount:
      row.max_discount_amount != null
        ? Number(row.max_discount_amount)
        : undefined,
    max_uses: row.max_uses != null ? Number(row.max_uses) : undefined,
    used_count: Number(row.used_count) || 0,
    expires_at: row.expires_at ? String(row.expires_at) : undefined,
    is_active: row.is_active !== false,
    is_single_use: Boolean(row.is_single_use) || Number(row.max_uses) === 1,
    created_at: String(row.created_at || new Date().toISOString()),
  };

  return {
    success: true,
    kind: "cart_coupon",
    coupon,
  };
}
