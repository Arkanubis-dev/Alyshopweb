"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import {
  getWalletStateForUser,
  redeemWalletCouponForUser,
} from "@/lib/wallet-service";
import { UserWalletState } from "@/types";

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
      error: "Debes iniciar sesión con tu cuenta de Google para redimir saldo en tu Monedero Virtual.",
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
