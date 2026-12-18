import crypto from "crypto";
import { createClient } from "./server";
import { createAdminClient } from "./admin";
import { getFallbackOrder } from "@/lib/orders-cache";
import { Order } from "@/types";

function tokensMatch(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Fetch an order by its consecutive code and validate its public token server-side
 * using admin/service credentials so `orders` can stay locked from anon REST reads.
 */
export async function getOrderByCodeAndToken(
  code: string,
  token?: string
): Promise<Order | null> {
  const cleanToken = token?.trim();
  const cleanCode = code?.trim();
  if (!cleanCode || !cleanToken || cleanToken.length < 12) {
    return null;
  }

  try {
    const supabase = createAdminClient() || (await createClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("orders")
        .select(`
          *,
          order_items (*)
        `)
        .eq("code", cleanCode)
        .eq("public_token", cleanToken)
        .single();

      if (!error && data && tokensMatch(data.public_token, cleanToken)) {
        return {
          id: data.id,
          code: data.code,
          public_token: data.public_token,
          customer_name: data.customer_name,
          customer_phone: data.customer_phone,
          customer_email: data.customer_email,
          customer_id_number: data.customer_id_number,
          city: data.city,
          neighborhood: data.neighborhood,
          address: data.address,
          notes: data.notes,
          delivery_method: data.delivery_method,
          subtotal: Number(data.subtotal),
          shipping_cost: Number(data.shipping_cost),
          total: Number(data.total),
          status:
            data.status === "ajuste_anterior" ||
            (typeof data.internal_notes === "string" &&
              data.internal_notes.includes("[Ajuste de pedido anterior]"))
              ? "ajuste_anterior"
              : data.status,
          internal_notes: data.internal_notes,
          created_at: data.created_at,
          parent_order_code: data.parent_order_code || undefined,
          coupon_code: data.coupon_code || undefined,
          discount_amount:
            data.discount_amount != null ? Number(data.discount_amount) : undefined,
          wallet_amount_used:
            data.wallet_amount_used != null
              ? Number(data.wallet_amount_used)
              : undefined,
          free_shipping_coupon: Boolean(data.free_shipping_coupon),
          order_items: (data.order_items || []).map((i: Record<string, unknown>) => ({
            id: String(i.id),
            order_id: String(i.order_id),
            product_id: i.product_id ? String(i.product_id) : undefined,
            product_name: String(i.product_name),
            unit_price: Number(i.unit_price),
            quantity: Number(i.quantity),
            subtotal: Number(i.subtotal),
            image_url: i.image_url ? String(i.image_url) : undefined,
            transferred_to_code: i.transferred_to_code
              ? String(i.transferred_to_code)
              : undefined,
            transferred_from_code: i.transferred_from_code
              ? String(i.transferred_from_code)
              : undefined,
          })),
        };
      }
    }

    const fallback = getFallbackOrder(cleanCode);
    if (fallback && tokensMatch(fallback.public_token, cleanToken)) {
      return fallback;
    }

    return null;
  } catch (err) {
    console.error("Error fetching order:", err);
    const fallback = getFallbackOrder(cleanCode);
    if (fallback && tokensMatch(fallback.public_token, cleanToken)) {
      return fallback;
    }
    return null;
  }
}
