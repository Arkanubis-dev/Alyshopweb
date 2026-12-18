"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { Coupon, CouponDiscountType, FlashDealsConfig } from "@/types";
import { calculateCouponDiscount } from "@/lib/promotions";
import { checkIsAdmin, requireAdmin } from "./auth";
import { recordAdminAuditLog } from "@/lib/audit-log";
import { sendSingleUseCouponEmail } from "@/lib/email";

const DEFAULT_FLASH_DEALS: FlashDealsConfig = {
  enabled: true,
  title: "Ofertas Relámpago",
  subtitle: "Descuentos especiales por tiempo limitado en Colombia",
  rolling_hours: 12,
  product_ids: [],
};

// Fallback local en memoria si la tabla coupons aún no ha sido creada
const globalForCoupons = global as unknown as { alyshopCouponsFallback?: Coupon[] };
const fallbackCouponsStore: Coupon[] =
  globalForCoupons.alyshopCouponsFallback || [];
if (process.env.NODE_ENV !== "production") {
  globalForCoupons.alyshopCouponsFallback = fallbackCouponsStore;
}

function mapDbCoupon(row: Record<string, unknown>): Coupon {
  const rawType = String(row.discount_type || "percent");
  const discountType: CouponDiscountType =
    rawType === "fixed" ||
    rawType === "free_shipping" ||
    rawType === "wallet_credit"
      ? rawType
      : "percent";

  return {
    id: String(row.id),
    code: String(row.code || "").toUpperCase(),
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
    intended_email: row.intended_email ? String(row.intended_email) : undefined,
    redeemed_by_email: row.redeemed_by_email
      ? String(row.redeemed_by_email)
      : undefined,
    redeemed_at: row.redeemed_at ? String(row.redeemed_at) : undefined,
    redeemed_order_code: row.redeemed_order_code
      ? String(row.redeemed_order_code)
      : undefined,
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

export async function validateCouponAction(
  rawCode: string,
  subtotal: number
): Promise<{
  valid: boolean;
  coupon?: Coupon;
  discountAmount?: number;
  freeShipping?: boolean;
  isWalletCoupon?: boolean;
  walletAmount?: number;
  error?: string;
}> {
  const code = rawCode.trim().toUpperCase().replace(/\s+/g, "");
  if (!code) {
    return { valid: false, error: "Ingresa un código de cupón." };
  }

  let found: Coupon | null = null;

  try {
    const supabase = createAdminClient() || (await createClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", code)
        .maybeSingle();

      if (!error && data) {
        found = mapDbCoupon(data as Record<string, unknown>);
      }
    }
  } catch {
    // Usar fallback si la tabla aún no existe
  }

  if (!found) {
    found = fallbackCouponsStore.find((c) => c.code === code) || null;
  }

  if (!found) {
    return { valid: false, error: "El cupón no existe o ya no está vigente." };
  }

  if (!found.is_active) {
    return {
      valid: false,
      error: found.redeemed_at
        ? "Este cupón de un solo uso ya fue redimido y dejó de ser válido."
        : "Este cupón está desactivado.",
    };
  }

  if (found.expires_at && new Date(found.expires_at).getTime() < Date.now()) {
    return { valid: false, error: "Este cupón ya expiró." };
  }

  if (found.max_uses && found.max_uses > 0 && found.used_count >= found.max_uses) {
    return {
      valid: false,
      error: "Este cupón ya fue redimido y alcanzó su límite de usos.",
    };
  }

  if (found.discount_type === "wallet_credit") {
    return {
      valid: false,
      isWalletCoupon: true,
      walletAmount: found.discount_value,
      coupon: found,
      error: `Este código acredita $${found.discount_value.toLocaleString("es-CO")} a tu Monedero Virtual.`,
    };
  }

  if (found.min_order_amount > 0 && subtotal < found.min_order_amount) {
    return {
      valid: false,
      error: `Este cupón aplica en compras desde $${found.min_order_amount.toLocaleString("es-CO")}.`,
    };
  }

  if (found.discount_type === "free_shipping") {
    return {
      valid: true,
      coupon: found,
      discountAmount: 0,
      freeShipping: true,
    };
  }

  const discountAmount = calculateCouponDiscount(found, subtotal);
  if (discountAmount <= 0) {
    return { valid: false, error: "El cupón no genera descuento en este pedido." };
  }

  return { valid: true, coupon: found, discountAmount, freeShipping: false };
}

export async function getAllCouponsAction(): Promise<Coupon[]> {
  await requireAdmin();
  try {
    const supabase = createAdminClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        return data.map((row) => mapDbCoupon(row as Record<string, unknown>));
      }
    }
  } catch {
    // Fallback abajo
  }
  return [...fallbackCouponsStore];
}

export interface CreateCouponInput {
  code: string;
  description?: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  min_order_amount?: number;
  max_discount_amount?: number | null;
  max_uses?: number | null;
  expires_at?: string | null;
  is_single_use?: boolean;
  intended_email?: string | null;
}

export async function createCouponAction(
  input: CreateCouponInput
): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const code = input.code.trim().toUpperCase().replace(/\s+/g, "");
  if (code.length < 3) {
    return { success: false, error: "El código debe tener al menos 3 caracteres." };
  }
  const value =
    input.discount_type === "free_shipping"
      ? 0
      : Number(input.discount_value) || 0;
  if (input.discount_type !== "free_shipping" && value <= 0) {
    return { success: false, error: "El valor debe ser mayor a 0." };
  }
  if (input.discount_type === "percent" && value > 95) {
    return { success: false, error: "El porcentaje máximo permitido es 95%." };
  }

  const singleUse =
    Boolean(input.is_single_use) ||
    input.discount_type === "wallet_credit" ||
    Number(input.max_uses) === 1;

  const payload = {
    code,
    description: (input.description || "").trim(),
    discount_type: input.discount_type,
    discount_value: value,
    min_order_amount: Math.max(0, Number(input.min_order_amount) || 0),
    max_discount_amount:
      input.discount_type === "percent" &&
      input.max_discount_amount &&
      Number(input.max_discount_amount) > 0
        ? Number(input.max_discount_amount)
        : null,
    max_uses: singleUse
      ? 1
      : input.max_uses && Number(input.max_uses) > 0
        ? Number(input.max_uses)
        : null,
    expires_at: input.expires_at ? new Date(input.expires_at).toISOString() : null,
    is_active: true,
    is_single_use: singleUse,
    intended_email: input.intended_email?.trim().toLowerCase() || null,
  };

  try {
    const supabase = createAdminClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("coupons")
        .insert(payload)
        .select()
        .single();

      if (error) {
        if (error.message?.includes("duplicate") || error.code === "23505") {
          return { success: false, error: `Ya existe un cupón con el código ${code}.` };
        }
        const needsSql =
          error.message?.includes("coupons_discount_type_check") ||
          error.message?.includes("is_single_use") ||
          error.message?.includes("intended_email");
        return {
          success: false,
          error: needsSql
            ? "Falta ejecutar supabase/migration_coupons_wallet.sql en Supabase para usar este tipo de cupón."
            : "Error creando cupón: " + error.message,
        };
      }

      revalidatePath("/admin/cupones");
      return { success: true, coupon: mapDbCoupon(data as Record<string, unknown>) };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error creando cupón";
    return { success: false, error: msg };
  }

  const localCoupon: Coupon = {
    id: `cpn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    description: payload.description,
    discount_type: payload.discount_type,
    discount_value: payload.discount_value,
    min_order_amount: payload.min_order_amount,
    max_discount_amount: payload.max_discount_amount ?? undefined,
    max_uses: payload.max_uses ?? undefined,
    used_count: 0,
    expires_at: payload.expires_at ?? undefined,
    is_active: true,
    is_single_use: singleUse,
    intended_email: payload.intended_email ?? undefined,
    created_at: new Date().toISOString(),
  };
  fallbackCouponsStore.unshift(localCoupon);
  return { success: true, coupon: localCoupon };
}

export interface GenerateSingleUseCouponsInput {
  discount_type: CouponDiscountType;
  discount_value: number;
  quantity: number;
  prefix?: string;
  description?: string;
  intended_email?: string;
  send_email?: boolean;
  min_order_amount?: number;
  expires_at?: string;
}

export async function generateSingleUseCouponsAction(
  input: GenerateSingleUseCouponsInput
): Promise<{
  success: boolean;
  coupons?: Coupon[];
  emailSent?: boolean;
  sentTo?: string;
  error?: string;
}> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }

  const qty = Math.min(20, Math.max(1, Math.floor(Number(input.quantity) || 1)));
  const defaultPrefix =
    input.discount_type === "free_shipping"
      ? "ALY-ENV"
      : input.discount_type === "wallet_credit"
        ? "ALY-WAL"
        : input.discount_type === "percent"
          ? `ALY-${Math.round(Number(input.discount_value) || 5)}P`
          : "ALY-GIFT";

  const cleanPrefix = (input.prefix?.trim() || defaultPrefix)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");

  const cleanIntendedEmail = input.intended_email?.trim().toLowerCase() || "";
  const hasValidRecipient =
    cleanIntendedEmail.includes("@") && cleanIntendedEmail.includes(".");

  const created: Coupon[] = [];

  for (let i = 0; i < qty; i++) {
    const token = crypto.randomBytes(3).toString("hex").toUpperCase();
    const code = `${cleanPrefix}-${token}`;
    const defaultDesc =
      input.discount_type === "free_shipping"
        ? "Cupón único de envío gratis"
        : input.discount_type === "wallet_credit"
          ? `Bono monedero virtual $${(Number(input.discount_value) || 0).toLocaleString("es-CO")}`
          : input.discount_type === "percent"
            ? `Cupón único ${input.discount_value}% descuento`
            : `Cupón único $${(Number(input.discount_value) || 0).toLocaleString("es-CO")} descuento`;

    const res = await createCouponAction({
      code,
      description: input.description?.trim() || defaultDesc,
      discount_type: input.discount_type,
      discount_value: input.discount_value,
      min_order_amount: input.min_order_amount || 0,
      max_uses: 1,
      is_single_use: true,
      intended_email:
        qty === 1 && cleanIntendedEmail ? cleanIntendedEmail : undefined,
      expires_at: input.expires_at || null,
    });

    if (!res.success) {
      return {
        success: created.length > 0,
        coupons: created,
        error: res.error,
      };
    }
    if (res.coupon) created.push(res.coupon);
  }

  let emailSent = false;
  let sentTo: string | undefined;

  if (
    qty === 1 &&
    hasValidRecipient &&
    input.send_email !== false &&
    created.length > 0
  ) {
    emailSent = await sendSingleUseCouponEmail({
      recipientEmail: cleanIntendedEmail,
      coupon: created[0],
    });
    if (emailSent) {
      sentTo = cleanIntendedEmail;
    }
  }

  await recordAdminAuditLog({
    action: `Generación de ${created.length} cupón(es) único(s)`,
    entity_type: "sistema",
    details: `Tipo: ${input.discount_type} • Código(s): ${created.map((c) => c.code).join(", ")}${cleanIntendedEmail ? ` • Para: ${cleanIntendedEmail}` : ""}${emailSent ? " (Correo enviado)" : ""}`,
  });

  revalidatePath("/admin/cupones");
  return { success: true, coupons: created, emailSent, sentTo };
}

export async function sendCouponByEmailAction(
  couponId: string,
  recipientEmail: string
): Promise<{ success: boolean; sentTo?: string; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }

    const cleanEmail = recipientEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      return {
        success: false,
        error: "Ingresa un correo electrónico válido (ej: cliente@gmail.com).",
      };
    }

    const supabase = createAdminClient();
    let targetCoupon: {
      id: string;
      code: string;
      discount_type: string;
      discount_value: number;
      min_order_amount?: number;
      expires_at?: string | null;
      description?: string | null;
      is_active: boolean;
      redeemed_at?: string | null;
    } | null = null;

    if (supabase) {
      const { data, error } = await supabase
        .from("coupons")
        .select(
          "id, code, description, discount_type, discount_value, min_order_amount, expires_at, is_active, redeemed_at"
        )
        .eq("id", couponId)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        targetCoupon = data;
      }
    } else {
      const found = fallbackCouponsStore.find((c) => c.id === couponId);
      if (found) {
        targetCoupon = found;
      }
    }

    if (!targetCoupon) {
      return { success: false, error: "No se encontró el cupón." };
    }
    if (targetCoupon.redeemed_at) {
      return {
        success: false,
        error: "Este cupón ya fue redimido y no se puede enviar.",
      };
    }
    if (!targetCoupon.is_active) {
      return {
        success: false,
        error: "Activa el cupón antes de enviarlo por correo.",
      };
    }

    const sent = await sendSingleUseCouponEmail({
      recipientEmail: cleanEmail,
      coupon: targetCoupon,
    });

    if (!sent) {
      return {
        success: false,
        error:
          "No se pudo enviar el correo (verifica RESEND_API_KEY en Vercel). Puedes copiar el texto manualmente.",
      };
    }

    if (supabase) {
      await supabase
        .from("coupons")
        .update({ intended_email: cleanEmail })
        .eq("id", couponId);
    } else {
      const found = fallbackCouponsStore.find((c) => c.id === couponId);
      if (found) found.intended_email = cleanEmail;
    }

    await recordAdminAuditLog({
      action: `Envío de cupón ${targetCoupon.code} por correo`,
      entity_type: "sistema",
      details: `Enviado a: ${cleanEmail}`,
    });

    revalidatePath("/admin/cupones");
    return { success: true, sentTo: cleanEmail };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al enviar el cupón por correo.",
    };
  }
}

export async function toggleCouponAction(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const supabase = createAdminClient();
    if (supabase) {
      const { error } = await supabase
        .from("coupons")
        .update({ is_active: isActive })
        .eq("id", id);
      if (error) throw error;
    } else {
      const found = fallbackCouponsStore.find((c) => c.id === id);
      if (found) found.is_active = isActive;
    }
    revalidatePath("/admin/cupones");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo actualizar el cupón",
    };
  }
}

export async function deleteCouponAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const supabase = createAdminClient();
    if (supabase) {
      const { error } = await supabase.from("coupons").delete().eq("id", id);
      if (error) throw error;
    } else {
      const idx = fallbackCouponsStore.findIndex((c) => c.id === id);
      if (idx > -1) fallbackCouponsStore.splice(idx, 1);
    }
    revalidatePath("/admin/cupones");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "No se pudo eliminar el cupón",
    };
  }
}

export async function getFlashDealsConfigAction(): Promise<FlashDealsConfig> {
  try {
    const supabase = createAdminClient() || (await createClient());
    if (supabase) {
      const { data } = await supabase
        .from("settings")
        .select("value")
        .eq("key", "flash_deals_config")
        .maybeSingle();

      if (data?.value && typeof data.value === "object") {
        const val = data.value as Partial<FlashDealsConfig>;
        return {
          enabled: val.enabled !== false,
          title: val.title || DEFAULT_FLASH_DEALS.title,
          subtitle: val.subtitle || DEFAULT_FLASH_DEALS.subtitle,
          ends_at: val.ends_at || undefined,
          rolling_hours: val.rolling_hours || 12,
          product_ids: Array.isArray(val.product_ids) ? val.product_ids : [],
        };
      }
    }
  } catch {
    // Usar defaults
  }

  return DEFAULT_FLASH_DEALS;
}

export async function saveFlashDealsConfigAction(
  config: FlashDealsConfig
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const supabase = createAdminClient();
    if (!supabase) {
      return { success: false, error: "Supabase no configurado." };
    }

    const { error } = await supabase.from("settings").upsert(
      {
        key: "flash_deals_config",
        value: {
          enabled: Boolean(config.enabled),
          title: (config.title || DEFAULT_FLASH_DEALS.title).trim(),
          subtitle: (config.subtitle || DEFAULT_FLASH_DEALS.subtitle).trim(),
          ends_at: config.ends_at || null,
          rolling_hours: Math.max(1, Number(config.rolling_hours) || 12),
          product_ids: Array.isArray(config.product_ids) ? config.product_ids : [],
        },
      },
      { onConflict: "key" }
    );

    if (error) throw error;

    revalidatePath("/");
    revalidatePath("/admin/cupones");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudo guardar la configuración de Ofertas Relámpago.",
    };
  }
}
