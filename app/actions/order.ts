"use server";

import { checkoutSchema, CheckoutSchemaType } from "@/lib/validations/checkout";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { getStoreSettings } from "@/lib/supabase/queries";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import { formatCOP } from "@/lib/utils";
import { Order, OrderItem } from "@/types";
import { saveFallbackOrder } from "@/lib/orders-cache";
import { recordOrderCustomerInternal } from "@/lib/customers-service";
import { sendNewOrderEmails } from "@/lib/email";
import { resolveRequestSiteUrl } from "@/lib/site-url";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/promotions";
import { validateCouponAction } from "./coupons";
import { incrementCouponUsageInternal } from "@/lib/coupons-service";
import { debitWalletForOrder } from "@/lib/wallet-service";
import { markCustomerCartRecovered } from "@/lib/abandoned-carts";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import crypto from "crypto";

interface CartInputItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  image_url?: string;
}

export interface CreateOrderResult {
  success: boolean;
  error?: string;
  order_code?: string;
  public_token?: string;
  whatsapp_url?: string;
}

export async function createOrderAction(
  formData: CheckoutSchemaType,
  cartItems: CartInputItem[],
  couponCode?: string,
  useWallet?: boolean
): Promise<CreateOrderResult> {
  // 1. Validar formulario con Zod
  const validation = checkoutSchema.safeParse(formData);
  if (!validation.success) {
    const firstError = validation.error.issues[0]?.message || "Datos del formulario inválidos";
    return { success: false, error: firstError };
  }

  const rawData = validation.data;

  // 1.1 Verificar sesión autenticada con Google cuando Supabase está configurado
  const userClient = await createClient();
  let verifiedEmail = rawData.customer_email;
  let verifiedUserId: string | undefined;
  if (userClient) {
    const {
      data: { user },
    } = await userClient.auth.getUser();

    if (!user || !user.email) {
      return {
        success: false,
        error: "Debes iniciar sesión con tu cuenta de Google para concretar tu compra.",
      };
    }
    verifiedEmail = user.email;
    verifiedUserId = user.id;
  }

  const data: CheckoutSchemaType = {
    ...rawData,
    customer_email: verifiedEmail,
  };

  // 2. Validar que el carrito no esté vacío
  if (!cartItems || cartItems.length === 0) {
    return { success: false, error: "El carrito de compras está vacío" };
  }

  const ip = await getRequestClientIp();
  const orderAllowed = checkRateLimit(`create-order:${ip}`, 10, 10 * 60 * 1000);
  if (!orderAllowed) {
    return {
      success: false,
      error:
        "Has enviado varios pedidos en muy poco tiempo. Espera unos minutos e intenta de nuevo.",
    };
  }

  // 2.0 Verificar precios reales, estado activo y stock desde el servidor
  const supabase = createAdminClient() || userClient;
  const verifiedItems: CartInputItem[] = [];

  if (supabase) {
    const uniqueIds = Array.from(
      new Set(cartItems.map((i) => i.product_id).filter(Boolean))
    );

    const { data: dbProducts, error: dbProdError } = await supabase
      .from("products")
      .select("id, name, price, stock, is_active, product_images(url, is_primary)")
      .in("id", uniqueIds);

    if (dbProdError || !dbProducts) {
      return {
        success: false,
        error: "No pudimos verificar el catálogo de productos. Intenta nuevamente.",
      };
    }

    const productMap = new Map(
      dbProducts.map((p: Record<string, unknown>) => [String(p.id), p])
    );

    for (const item of cartItems) {
      const safeQty = Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1)));
      const dbProd = productMap.get(item.product_id);
      if (!dbProd || dbProd.is_active === false) {
        return {
          success: false,
          error: `El producto "${item.name}" ya no está disponible.`,
        };
      }
      const stock = Number(dbProd.stock ?? 0);
      if (stock < safeQty) {
        return {
          success: false,
          error: `Stock insuficiente para "${String(dbProd.name || item.name)}". Solo quedan ${Math.max(0, stock)} disponibles.`,
        };
      }
      const imgs = Array.isArray(dbProd.product_images)
        ? (dbProd.product_images as Array<{ url?: unknown; is_primary?: unknown }>)
        : [];
      const primaryImg = imgs.find((im) => im.is_primary) || imgs[0];
      const resolvedImageUrl =
        typeof primaryImg?.url === "string" && primaryImg.url
          ? primaryImg.url
          : item.image_url;
      verifiedItems.push({
        product_id: String(dbProd.id),
        name: String(dbProd.name || item.name),
        price: Math.max(0, Number(dbProd.price) || 0),
        quantity: safeQty,
        image_url: resolvedImageUrl,
      });
    }
  } else {
    for (const item of cartItems) {
      const safeQty = Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1)));
      const mockProd = MOCK_PRODUCTS.find((p) => p.id === item.product_id);
      if (!mockProd) {
        return {
          success: false,
          error: `El producto "${item.name}" no existe.`,
        };
      }
      if (mockProd.stock < safeQty) {
        return {
          success: false,
          error: `Stock insuficiente para "${mockProd.name}". Solo quedan ${mockProd.stock} disponibles.`,
        };
      }
      verifiedItems.push({
        product_id: mockProd.id,
        name: mockProd.name,
        price: mockProd.price,
        quantity: safeQty,
        image_url: mockProd.images?.[0]?.url || item.image_url,
      });
    }
  }

  // 2.1 Validar cupón en el servidor usando precios verificados del catálogo
  const rawCartSubtotal = verifiedItems.reduce((acc, i) => acc + i.price * i.quantity, 0);
  let appliedCouponCode: string | undefined;
  let discountAmount = 0;
  let freeShippingByCoupon = false;

  if (couponCode && couponCode.trim()) {
    const couponCheck = await validateCouponAction(couponCode, rawCartSubtotal);
    if (!couponCheck.valid || !couponCheck.coupon) {
      return {
        success: false,
        error: couponCheck.error || "El cupón aplicado ya no es válido.",
      };
    }
    appliedCouponCode = couponCheck.coupon.code;
    discountAmount = couponCheck.discountAmount || 0;
    freeShippingByCoupon = couponCheck.freeShipping === true;
  }

  // 3. Obtener configuración de WhatsApp
  const settings = await getStoreSettings();
  const whatsappNumber =
    settings?.whatsapp?.number ||
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ||
    "573213052913";
  const siteUrl = await resolveRequestSiteUrl();

  const fullAddress = data.address + (data.indications ? ` (${data.indications})` : "");
  const deliveryText =
    data.delivery_method === "envio" ? "Envío a domicilio" : "Recoger en punto de entrega";

  // Formato de fecha en Colombia DD/MM/AAAA
  const today = new Date();
  const dateFormatted = today.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  try {
    // =========================================================================
    // INTENTO 1: SUPABASE (RPC o Inserción Directa)
    // =========================================================================
    if (supabase) {
      const rpcItems = verifiedItems.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
      }));

      let rpcResult: {
        order_id?: string;
        code: string;
        public_token: string;
        subtotal: number | string;
        total: number | string;
      } | null = null;
      let rpcError: { message?: string } | null = null;

      // 1.1 Intentar RPC con la firma completa (incluyendo email y cédula)
      const resFull = await supabase.rpc("create_order", {
        p_customer_name: data.customer_name,
        p_customer_phone: data.customer_phone,
        p_customer_email: data.customer_email,
        p_customer_id_number: data.customer_id_number,
        p_city: data.city,
        p_neighborhood: data.neighborhood,
        p_address: fullAddress,
        p_delivery_method: data.delivery_method,
        p_notes: data.notes || null,
        p_shipping_cost: 0,
        p_items: rpcItems,
      });

      if (!resFull.error && resFull.data) {
        rpcResult = resFull.data;
      } else {
        // Si el error es de stock, informar de inmediato
        if (
          resFull.error?.message?.includes("Stock insuficiente") ||
          resFull.error?.message?.includes("no existe")
        ) {
          return { success: false, error: resFull.error.message };
        }

        // 1.2 Si falló por discrepancia de firma (por ejemplo antes de aplicar la migración SQL),
        // reintentar con la firma original para que el pedido sí quede guardado en Supabase
        const resLegacy = await supabase.rpc("create_order", {
          p_customer_name: data.customer_name,
          p_customer_phone: data.customer_phone,
          p_city: data.city,
          p_neighborhood: data.neighborhood,
          p_address: fullAddress,
          p_delivery_method: data.delivery_method,
          p_notes: data.notes || null,
          p_shipping_cost: 0,
          p_items: rpcItems,
        });

        if (!resLegacy.error && resLegacy.data) {
          rpcResult = resLegacy.data;
          try {
            await supabase
              .from("orders")
              .update({
                customer_email: data.customer_email,
                customer_id_number: data.customer_id_number,
              })
              .eq("code", resLegacy.data.code);
          } catch {}
        } else {
          // 1.3 Inserción directa en tabla orders si ambos RPCs fallan
          try {
            let nextCode = "ALY-0001";
            const { data: latestOrder } = await supabase
              .from("orders")
              .select("code")
              .order("created_at", { ascending: false })
              .limit(1);
            if (latestOrder && latestOrder.length > 0 && latestOrder[0]?.code) {
              const match = latestOrder[0].code.match(/ALY-(\d+)/);
              if (match) {
                nextCode = `ALY-${String(parseInt(match[1], 10) + 1).padStart(4, "0")}`;
              }
            }

            const token = crypto.randomBytes(16).toString("hex");
            const calcSubtotal = verifiedItems.reduce((acc, i) => acc + i.price * i.quantity, 0);

            const directPayload: Record<string, unknown> = {
              code: nextCode,
              public_token: token,
              customer_name: data.customer_name,
              customer_phone: data.customer_phone,
              city: data.city,
              neighborhood: data.neighborhood,
              address: fullAddress,
              delivery_method: data.delivery_method,
              notes: data.notes || null,
              subtotal: calcSubtotal,
              shipping_cost: 0,
              total: calcSubtotal,
              status: "pendiente",
            };

            // Intentar con customer_email y customer_id_number
            let directOrder: {
              id: string;
              code: string;
              public_token: string;
              subtotal: number;
              total: number;
            } | null = null;
            const { data: dOrder, error: dErr } = await supabase
              .from("orders")
              .insert({
                ...directPayload,
                customer_email: data.customer_email,
                customer_id_number: data.customer_id_number,
              })
              .select()
              .single();

            if (!dErr && dOrder) {
              directOrder = dOrder;
            } else {
              // Si falla por columnas, insertar sin ellas
              const { data: dOrderSafe } = await supabase
                .from("orders")
                .insert(directPayload)
                .select()
                .single();
              directOrder = dOrderSafe;
            }

            if (directOrder) {
              await supabase.from("order_items").insert(
                verifiedItems.map((ci) => ({
                  order_id: directOrder.id,
                  product_id: ci.product_id,
                  product_name: ci.name,
                  unit_price: ci.price,
                  quantity: ci.quantity,
                  subtotal: ci.price * ci.quantity,
                  image_url: ci.image_url,
                }))
              );

              rpcResult = {
                order_id: directOrder.id,
                code: directOrder.code,
                public_token: directOrder.public_token,
                subtotal: directOrder.subtotal,
                total: directOrder.total,
              };
              rpcError = null;
            } else {
              rpcError = resLegacy.error || resFull.error;
            }
          } catch {
            rpcError = resLegacy.error || resFull.error;
          }
        }
      }

      if (!rpcError && rpcResult) {
        const orderCode = rpcResult.code;
        const publicToken = rpcResult.public_token;
        const subtotal = Number(rpcResult.subtotal);

        if (appliedCouponCode) {
          const claimRes = await incrementCouponUsageInternal(
            appliedCouponCode,
            verifiedEmail,
            orderCode
          );
          if (!claimRes.ok) {
            discountAmount = 0;
            freeShippingByCoupon = false;
            appliedCouponCode = undefined;
          }
        }

        const afterCoupon = Math.max(0, subtotal - discountAmount);
        let walletAmountUsed = 0;
        if (useWallet && verifiedUserId && afterCoupon > 0) {
          const debitRes = await debitWalletForOrder({
            userId: verifiedUserId,
            email: verifiedEmail,
            maxAllowedToDebit: afterCoupon,
            orderCode,
          });
          walletAmountUsed = debitRes.debited;
        }

        const total = Math.max(0, afterCoupon - walletAmountUsed);

        if (
          supabase &&
          (appliedCouponCode || walletAmountUsed > 0 || freeShippingByCoupon)
        ) {
          try {
            const { error: discErr } = await supabase
              .from("orders")
              .update({
                total,
                coupon_code: appliedCouponCode || null,
                discount_amount: discountAmount,
                wallet_amount_used: walletAmountUsed,
                free_shipping_coupon: freeShippingByCoupon,
              })
              .eq("code", orderCode);

            if (discErr) {
              const notesParts: string[] = [];
              if (appliedCouponCode) {
                notesParts.push(
                  freeShippingByCoupon
                    ? `Cupón ${appliedCouponCode} (Envío gratis)`
                    : `Cupón ${appliedCouponCode} (-${formatCOP(discountAmount)})`
                );
              }
              if (walletAmountUsed > 0) {
                notesParts.push(`Monedero usado (-${formatCOP(walletAmountUsed)})`);
              }
              await supabase
                .from("orders")
                .update({
                  total,
                  internal_notes: notesParts.join(" | "),
                })
                .eq("code", orderCode);
            }
          } catch {}
        }

        const savedOrder: Order = {
          id: rpcResult.order_id || `ord-${Date.now()}`,
          code: orderCode,
          public_token: publicToken,
          customer_name: data.customer_name,
          customer_phone: data.customer_phone,
          customer_email: data.customer_email,
          customer_id_number: data.customer_id_number,
          city: data.city,
          neighborhood: data.neighborhood,
          address: fullAddress,
          notes: data.notes || undefined,
          delivery_method: data.delivery_method,
          subtotal,
          shipping_cost: 0,
          total,
          coupon_code: appliedCouponCode,
          discount_amount: discountAmount,
          wallet_amount_used: walletAmountUsed,
          free_shipping_coupon: freeShippingByCoupon,
          status: "pendiente",
          created_at: new Date().toISOString(),
          order_items: verifiedItems.map((ci, idx) => ({
            id: `item-${idx}-${Date.now()}`,
            order_id: rpcResult.order_id || orderCode,
            product_id: ci.product_id,
            product_name: ci.name,
            unit_price: ci.price,
            quantity: ci.quantity,
            subtotal: ci.price * ci.quantity,
            image_url: ci.image_url,
          })),
        };

        // Guardar copia local persistente de respaldo
        saveFallbackOrder(savedOrder);

        // Registrar cliente (nuevo o actualización) para futuras campañas publicitarias
        await recordOrderCustomerInternal({
          id_number: data.customer_id_number,
          name: data.customer_name,
          email: data.customer_email,
          phone: data.customer_phone,
          city: data.city,
          neighborhood: data.neighborhood,
          address: fullAddress,
          total,
        });

        await sendNewOrderEmails(savedOrder);
        await markCustomerCartRecovered(data.customer_email);

        // Construir mensaje de WhatsApp según el formato exacto requerido
        const whatsappMessage = buildWhatsAppMessage({
          orderCode,
          dateFormatted,
          customerName: data.customer_name,
          customerPhone: data.customer_phone,
          customerEmail: data.customer_email,
          customerIdNumber: data.customer_id_number,
          city: data.city,
          address: fullAddress,
          neighborhood: data.neighborhood,
          deliveryText,
          deliveryMethod: data.delivery_method,
          items: verifiedItems,
          subtotal,
          couponCode: appliedCouponCode,
          discountAmount,
          walletAmountUsed,
          freeShippingByCoupon,
          total,
          siteUrl,
          publicToken,
        });

        const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

        try {
          revalidatePath("/admin/pedidos");
          revalidatePath("/admin/clientes");
          revalidatePath("/admin/cupones");
          revalidatePath("/admin", "layout");
          revalidatePath("/admin");
          revalidatePath("/mi-cuenta");
          revalidatePath(`/pedido/${orderCode}`);
          revalidatePath("/");
        } catch {}

        return {
          success: true,
          order_code: orderCode,
          public_token: publicToken,
          whatsapp_url: whatsappUrl,
        };
      } else if (rpcError) {
        console.warn("Supabase RPC failed or returned error, evaluating fallback:", rpcError);
        if (
          rpcError.message?.includes("Stock insuficiente") ||
          rpcError.message?.includes("no existe")
        ) {
          return { success: false, error: rpcError.message };
        }
      }
    }

    // =========================================================================
    // INTENTO 2: FALLBACK LOCAL (Modo desarrollo antes de conectar credenciales)
    // =========================================================================
    // Generar código consecutivo y token aleatorio
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `ALY-${randomNum}`;
    const publicToken = crypto.randomBytes(16).toString("hex");

    const subtotal = verifiedItems.reduce((acc, i) => acc + i.price * i.quantity, 0);
    const shippingCost = 0;
    const total = Math.max(0, subtotal - discountAmount) + shippingCost;
    if (appliedCouponCode) {
      await incrementCouponUsageInternal(appliedCouponCode, verifiedEmail, orderCode);
    }

    const orderItems: OrderItem[] = verifiedItems.map((item, idx) => ({
      id: `item-${idx}-${Date.now()}`,
      order_id: `order-${Date.now()}`,
      product_id: item.product_id,
      product_name: item.name,
      unit_price: item.price,
      quantity: item.quantity,
      subtotal: item.price * item.quantity,
      image_url: item.image_url,
    }));

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      code: orderCode,
      public_token: publicToken,
      customer_name: data.customer_name,
      customer_phone: data.customer_phone,
      customer_email: data.customer_email,
      customer_id_number: data.customer_id_number,
      city: data.city,
      neighborhood: data.neighborhood,
      address: fullAddress,
      notes: data.notes || undefined,
      delivery_method: data.delivery_method,
      subtotal,
      shipping_cost: shippingCost,
      total,
      coupon_code: appliedCouponCode,
      discount_amount: discountAmount,
      free_shipping_coupon: freeShippingByCoupon,
      status: "pendiente",
      created_at: new Date().toISOString(),
      order_items: orderItems,
    };

    saveFallbackOrder(newOrder);

    // Registrar cliente en base de datos publicitaria
    await recordOrderCustomerInternal({
      id_number: data.customer_id_number,
      name: data.customer_name,
      email: data.customer_email,
      phone: data.customer_phone,
      city: data.city,
      neighborhood: data.neighborhood,
      address: fullAddress,
      total,
    });

    // Enviar notificación automática por correo al administrador y recibo al cliente
    await sendNewOrderEmails(newOrder);
    await markCustomerCartRecovered(data.customer_email);

    const whatsappMessage = buildWhatsAppMessage({
      orderCode,
      dateFormatted,
      customerName: data.customer_name,
      customerPhone: data.customer_phone,
      customerEmail: data.customer_email,
      customerIdNumber: data.customer_id_number,
      city: data.city,
      address: fullAddress,
      neighborhood: data.neighborhood,
      deliveryText,
      deliveryMethod: data.delivery_method,
      items: verifiedItems,
      subtotal,
      couponCode: appliedCouponCode,
      discountAmount,
      walletAmountUsed: 0,
      freeShippingByCoupon,
      total,
      siteUrl,
      publicToken,
    });

    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

    try {
      revalidatePath("/admin/pedidos");
      revalidatePath("/admin/clientes");
      revalidatePath("/admin", "layout");
      revalidatePath("/admin");
      revalidatePath(`/pedido/${orderCode}`);
      revalidatePath("/");
    } catch {}

    return {
      success: true,
      order_code: orderCode,
      public_token: publicToken,
      whatsapp_url: whatsappUrl,
    };
  } catch (err: unknown) {
    console.error("Error creating order:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al procesar el pedido.",
    };
  }
}

/**
 * Formateador del mensaje de WhatsApp exactamente según la especificación del negocio
 */
function buildWhatsAppMessage({
  orderCode,
  dateFormatted,
  customerName,
  customerPhone,
  customerEmail,
  customerIdNumber,
  city,
  address,
  neighborhood,
  deliveryText,
  deliveryMethod,
  items,
  subtotal,
  couponCode,
  discountAmount = 0,
  walletAmountUsed = 0,
  freeShippingByCoupon = false,
  total,
  siteUrl,
  publicToken,
}: {
  orderCode: string;
  dateFormatted: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerIdNumber: string;
  city: string;
  address: string;
  neighborhood: string;
  deliveryText: string;
  deliveryMethod: "envio" | "recoger";
  items: CartInputItem[];
  subtotal: number;
  couponCode?: string;
  discountAmount?: number;
  walletAmountUsed?: number;
  freeShippingByCoupon?: boolean;
  total: number;
  siteUrl: string;
  publicToken: string;
}): string {
  const productLines = items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} x${item.quantity} — ${formatCOP(item.price * item.quantity)}`
    )
    .join("\n");

  const invoiceUrl = `${siteUrl}/pedido/${orderCode}?token=${publicToken}`;
  const shippingText =
    deliveryMethod === "recoger"
      ? "Gratis (Recoger en punto)"
      : freeShippingByCoupon
      ? `GRATIS 🎉 (Cupón ${couponCode || "envío gratis"})`
      : Math.max(0, subtotal - discountAmount) >= FREE_SHIPPING_THRESHOLD
      ? "GRATIS 🎉 (Compra ≥ $90.000)"
      : "Por confirmar";
  const discountLine =
    couponCode && discountAmount > 0
      ? `\n*Cupón (${couponCode}):* -${formatCOP(discountAmount)}`
      : couponCode && freeShippingByCoupon
      ? `\n*Cupón (${couponCode}):* Envío GRATIS`
      : "";
  const walletLine =
    walletAmountUsed > 0
      ? `\n*Monedero Virtual usado:* -${formatCOP(walletAmountUsed)}`
      : "";

  return `*Nuevo pedido alyshop*
*Pedido:* ${orderCode}
*Fecha:* ${dateFormatted}
-----------------------------
*Cliente:* ${customerName}
*Celular:* ${customerPhone}
*Cédula / Documento:* ${customerIdNumber}
*Correo electrónico:* ${customerEmail}
*Ciudad:* ${city}
*Dirección:* ${address}, Barrio ${neighborhood}
*Entrega:* ${deliveryText}
-----------------------------
*Productos:*
${productLines}
-----------------------------
*Subtotal:* ${formatCOP(subtotal)}${discountLine}${walletLine}
*Envío:* ${shippingText}
*TOTAL:* ${formatCOP(total)}
-----------------------------
Ver factura: ${invoiceUrl}`;
}
