import { createAdminClient } from "@/lib/supabase/admin";
import { UserWalletState, WalletTransactionRecord } from "@/types";

export async function getWalletStateForUser(
  userId: string
): Promise<UserWalletState> {
  const empty: UserWalletState = { balance: 0, transactions: [] };
  const admin = createAdminClient();
  if (!admin || !userId) return empty;

  try {
    const [walletRes, txRes] = await Promise.all([
      admin
        .from("user_wallets")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle(),
      admin
        .from("wallet_transactions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    const balance = Math.max(0, Number(walletRes.data?.balance) || 0);
    const transactions: WalletTransactionRecord[] = (txRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        user_id: String(r.user_id),
        email: String(r.email || ""),
        type:
          r.type === "debit_order" || r.type === "refund"
            ? r.type
            : "credit_coupon",
        amount: Number(r.amount) || 0,
        coupon_code: r.coupon_code ? String(r.coupon_code) : undefined,
        order_code: r.order_code ? String(r.order_code) : undefined,
        description: String(r.description || ""),
        created_at: String(r.created_at || new Date().toISOString()),
      })
    );

    return { balance, transactions };
  } catch {
    return empty;
  }
}

export async function redeemWalletCouponForUser({
  code,
  userId,
  email,
}: {
  code: string;
  userId: string;
  email: string;
}): Promise<{
  success: boolean;
  amountCredited?: number;
  newBalance?: number;
  error?: string;
}> {
  const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanCode) {
    return { success: false, error: "Ingresa un código para redimir." };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { success: false, error: "Servicio de billetera no disponible." };
  }

  const { data: coupon, error: lookupError } = await admin
    .from("coupons")
    .select("*")
    .eq("code", cleanCode)
    .maybeSingle();

  if (lookupError) {
    return {
      success: false,
      error:
        "No se pudo verificar el código (verifica la migración SQL de cupones y billetera).",
    };
  }

  if (!coupon) {
    return { success: false, error: "El código ingresado no existe." };
  }

  if (coupon.discount_type !== "wallet_credit") {
    return {
      success: false,
      error:
        "Este código es un cupón para usar directamente en el carrito/checkout, no es saldo de billetera.",
    };
  }

  if (!coupon.is_active || Number(coupon.used_count || 0) >= 1) {
    return {
      success: false,
      error: "Este código ya fue redimido anteriormente y dejó de ser válido.",
    };
  }

  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
    return { success: false, error: "Este código ya venció." };
  }

  const creditAmount = Math.max(0, Math.round(Number(coupon.discount_value) || 0));
  if (creditAmount <= 0) {
    return { success: false, error: "El valor del código es inválido." };
  }

  // Atomic single-use claim: prevents double-redemption from concurrent requests
  const { data: claimed, error: claimErr } = await admin
    .from("coupons")
    .update({
      is_active: false,
      used_count: 1,
      redeemed_by_email: cleanEmail,
      redeemed_at: new Date().toISOString(),
      redeemed_order_code: "MONEDERO",
    })
    .eq("id", coupon.id)
    .eq("is_active", true)
    .eq("used_count", 0)
    .select("id")
    .maybeSingle();

  if (claimErr || !claimed) {
    return {
      success: false,
      error: "Este código ya fue redimido o está inactivo.",
    };
  }

  // Credit user wallet
  const { data: existingWallet, error: walletErr } = await admin
    .from("user_wallets")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle();

  if (walletErr) {
    return {
      success: false,
      error:
        "Falta ejecutar supabase/migration_coupons_wallet.sql en Supabase para activar el Monedero Virtual.",
    };
  }

  const prevBalance = Math.max(0, Number(existingWallet?.balance) || 0);
  const newBalance = prevBalance + creditAmount;

  await admin.from("user_wallets").upsert(
    {
      user_id: userId,
      email: cleanEmail,
      balance: newBalance,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  await admin.from("wallet_transactions").insert({
    user_id: userId,
    email: cleanEmail,
    type: "credit_coupon",
    amount: creditAmount,
    coupon_code: cleanCode,
    description: `Recarga por cupón ${cleanCode}`,
  });

  return {
    success: true,
    amountCredited: creditAmount,
    newBalance,
  };
}

export async function debitWalletForOrder({
  userId,
  email,
  maxAllowedToDebit,
  orderCode,
}: {
  userId: string;
  email: string;
  maxAllowedToDebit: number;
  orderCode: string;
}): Promise<{ debited: number }> {
  const admin = createAdminClient();
  if (!admin || maxAllowedToDebit <= 0) return { debited: 0 };

  try {
    const { data: wallet } = await admin
      .from("user_wallets")
      .select("balance")
      .eq("user_id", userId)
      .maybeSingle();

    const currentBalance = Math.max(0, Number(wallet?.balance) || 0);
    const toDebit = Math.min(currentBalance, Math.floor(maxAllowedToDebit));
    if (toDebit <= 0) return { debited: 0 };

    const nextBalance = currentBalance - toDebit;
    const { data: updated } = await admin
      .from("user_wallets")
      .update({
        balance: nextBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .eq("balance", currentBalance)
      .select("balance")
      .maybeSingle();

    if (!updated) return { debited: 0 };

    await admin.from("wallet_transactions").insert({
      user_id: userId,
      email: email.trim().toLowerCase(),
      type: "debit_order",
      amount: toDebit,
      order_code: orderCode,
      description: `Uso de saldo en pedido ${orderCode}`,
    });

    return { debited: toDebit };
  } catch {
    return { debited: 0 };
  }
}
