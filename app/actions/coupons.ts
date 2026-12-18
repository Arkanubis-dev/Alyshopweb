"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { Coupon, FlashDealsConfig } from "@/types";
import { calculateCouponDiscount } from "@/lib/promotions";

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
  return {
    id: String(row.id),
    code: String(row.code || "").toUpperCase(),
    description: String(row.description || ""),
    discount_type: row.discount_type === "fixed" ? "fixed" : "percent",
    discount_value: Number(row.discount_value) || 0,
    min_order_amount: Number(row.min_order_amount) || 0,
    max_discount_amount:
      row.max_discount_amount != null ? Number(row.max_discount_amount) : undefined,
    max_uses: row.max_uses != null ? Number(row.max_uses) : undefined,
    used_count: Number(row.used_count) || 0,
    expires_at: row.expires_at ? String(row.expires_at) : undefined,
    is_active: row.is_active !== false,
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
  error?: string;
}> {
  const code = rawCode.trim().toUpperCase();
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
    return { valid: false, error: "Este cupón está desactivado." };
  }

  if (found.expires_at && new Date(found.expires_at).getTime() < Date.now()) {
    return { valid: false, error: "Este cupón ya expiró." };
  }

  if (found.max_uses && found.max_uses > 0 && found.used_count >= found.max_uses) {
    return { valid: false, error: "Este cupón ya alcanzó el límite de usos." };
  }

  if (found.min_order_amount > 0 && subtotal < found.min_order_amount) {
    return {
      valid: false,
      error: `Este cupón aplica en compras desde $${found.min_order_amount.toLocaleString("es-CO")}.`,
    };
  }

  const discountAmount = calculateCouponDiscount(found, subtotal);
  if (discountAmount <= 0) {
    return { valid: false, error: "El cupón no genera descuento en este pedido." };
  }

  return { valid: true, coupon: found, discountAmount };
}

export async function incrementCouponUsage(code: string): Promise<void> {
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

  const fb = fallbackCouponsStore.find((c) => c.code === cleanCode);
  if (fb) fb.used_count += 1;
}

export async function getAllCouponsAction(): Promise<Coupon[]> {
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
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_order_amount?: number;
  max_discount_amount?: number | null;
  max_uses?: number | null;
  expires_at?: string | null;
}

export async function createCouponAction(
  input: CreateCouponInput
): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  const code = input.code.trim().toUpperCase().replace(/\s+/g, "");
  if (code.length < 3) {
    return { success: false, error: "El código debe tener al menos 3 caracteres." };
  }
  const value = Number(input.discount_value) || 0;
  if (value <= 0) {
    return { success: false, error: "El descuento debe ser mayor a 0." };
  }
  if (input.discount_type === "percent" && value > 95) {
    return { success: false, error: "El porcentaje máximo permitido es 95%." };
  }

  const payload = {
    code,
    description: (input.description || "").trim(),
    discount_type: input.discount_type,
    discount_value: value,
    min_order_amount: Math.max(0, Number(input.min_order_amount) || 0),
    max_discount_amount:
      input.max_discount_amount && Number(input.max_discount_amount) > 0
        ? Number(input.max_discount_amount)
        : null,
    max_uses:
      input.max_uses && Number(input.max_uses) > 0 ? Number(input.max_uses) : null,
    expires_at: input.expires_at ? new Date(input.expires_at).toISOString() : null,
    is_active: true,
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
        return {
          success: false,
          error:
            "Aún falta ejecutar la migración SQL de cupones en Supabase: " +
            error.message,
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
    id: `cpn-${Date.now()}`,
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
    created_at: new Date().toISOString(),
  };
  fallbackCouponsStore.unshift(localCoupon);
  return { success: true, coupon: localCoupon };
}

export async function toggleCouponAction(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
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
