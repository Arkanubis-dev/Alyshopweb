"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { Order, OrderStatus, UpdateOrderInput } from "@/types";
import { fallbackOrders, getAllFallbackOrders, removeFallbackOrder, saveFallbackOrder } from "@/lib/orders-cache";
import { updateProductStockAction } from "./inventory";
import { getAllAdminProducts } from "./products";
import { recordOrderCustomerInternal } from "@/lib/customers-service";
import { checkIsAdmin, requireAdmin } from "./auth";
import { recordAdminAuditLog } from "@/lib/audit-log";
import {
  sendNewOrderEmails,
  sendOrderDeletedAdminEmail,
  sendOrderStatusChangedEmails,
  sendOrderUpdatedAdminEmail,
} from "@/lib/email";

export async function getAllAdminOrdersAction(): Promise<Order[]> {
  await requireAdmin();
  try {
    const supabase = createAdminClient();
    const ordersMap = new Map<string, Order>();

    if (supabase) {
      const { data, error } = await supabase
        .from("orders")
        .select(`
          *,
          order_items (*)
        `)
        .order("created_at", { ascending: false });

      if (!error && data) {
        for (const d of data) {
          const ord: Order = {
            id: d.id,
            code: d.code,
            public_token: d.public_token,
            customer_name: d.customer_name,
            customer_phone: d.customer_phone,
            customer_email: d.customer_email,
            customer_id_number: d.customer_id_number,
            city: d.city,
            neighborhood: d.neighborhood,
            address: d.address,
            notes: d.notes,
            delivery_method: d.delivery_method,
            subtotal: Number(d.subtotal),
            shipping_cost: Number(d.shipping_cost),
            total: Number(d.total),
            status:
              d.status === "ajuste_anterior" ||
              (typeof d.internal_notes === "string" &&
                d.internal_notes.includes("[Ajuste de pedido anterior]"))
                ? "ajuste_anterior"
                : d.status,
            internal_notes: d.internal_notes,
            created_at: d.created_at,
            parent_order_code: d.parent_order_code || undefined,
            coupon_code: d.coupon_code || undefined,
            discount_amount:
              d.discount_amount != null ? Number(d.discount_amount) : undefined,
            wallet_amount_used:
              d.wallet_amount_used != null
                ? Number(d.wallet_amount_used)
                : undefined,
            free_shipping_coupon: Boolean(d.free_shipping_coupon),
            order_items: (d.order_items || []).map((i: any) => ({
              id: i.id,
              order_id: i.order_id,
              product_id: i.product_id,
              product_name: i.product_name,
              unit_price: Number(i.unit_price),
              quantity: i.quantity,
              subtotal: Number(i.subtotal),
              image_url: i.image_url,
              transferred_to_code: i.transferred_to_code || undefined,
              transferred_from_code: i.transferred_from_code || undefined,
            })),
          };
          ordersMap.set(ord.code, ord);
          ordersMap.set(ord.id, ord);
        }
      }
    }

    // Combinar con almacenamiento persistente local
    const localOrders = getAllFallbackOrders();
    for (const lo of localOrders) {
      if (!ordersMap.has(lo.code) && !ordersMap.has(lo.id)) {
        ordersMap.set(lo.code, lo);
        ordersMap.set(lo.id, lo);
      }
    }

    const uniqueOrders = new Map<string, Order>();
    for (const o of ordersMap.values()) {
      uniqueOrders.set(o.id, o);
    }

    return Array.from(uniqueOrders.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch (err) {
    console.error("Error in getAllAdminOrdersAction:", err);
    return getAllFallbackOrders();
  }
}

export async function updateOrderStatusAction(
  orderId: string,
  newStatus: OrderStatus
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const orders = await getAllAdminOrdersAction();
    const order = orders.find((o) => o.id === orderId || o.code === orderId);
    if (!order) return { success: false, error: "Pedido no encontrado" };

    const oldStatus = order.status;
    if (oldStatus === newStatus) return { success: true };

    const allProducts = await getAllAdminProducts();

    // =========================================================================
    // REGLA DE INVENTARIO:
    // Al pasar a 'confirmado': descontar stock de cada producto.
    // =========================================================================
    if (newStatus === "confirmado" && oldStatus === "pendiente") {
      // 1. Validar existencias
      for (const item of order.order_items || []) {
        if (item.product_id) {
          const prod = allProducts.find((p) => p.id === item.product_id);
          if (prod && prod.stock < item.quantity) {
            return {
              success: false,
              error: `No hay stock suficiente para confirmar: "${prod.name}" tiene ${prod.stock} disponibles y el pedido requiere ${item.quantity}.`,
            };
          }
        }
      }

      // 2. Descontar stock
      for (const item of order.order_items || []) {
        if (item.product_id) {
          const prod = allProducts.find((p) => p.id === item.product_id);
          if (prod) {
            const nextStock = Math.max(0, prod.stock - item.quantity);
            await updateProductStockAction(
              prod.id,
              nextStock,
              `Salida por venta pedido ${order.code}`,
              "salida"
            );
          }
        }
      }
    }

    // =========================================================================
    // REGLA DE INVENTARIO:
    // Si se cancela un pedido previamente confirmado o enviado: devolver stock.
    // =========================================================================
    if (newStatus === "cancelado" && (oldStatus === "confirmado" || oldStatus === "enviado")) {
      for (const item of order.order_items || []) {
        if (item.product_id) {
          const prod = allProducts.find((p) => p.id === item.product_id);
          if (prod) {
            const nextStock = prod.stock + item.quantity;
            await updateProductStockAction(
              prod.id,
              nextStock,
              `Devolución por cancelación pedido ${order.code}`,
              "devolucion"
            );
          }
        }
      }
    }

    // Actualizar estado en Supabase
    const supabase = createAdminClient();
    if (supabase) {
      const { error: updateErr } = await supabase
        .from("orders")
        .update({ status: newStatus })
        .eq("id", order.id);

      if (
        updateErr &&
        (updateErr.message?.includes("orders_status_check") ||
          updateErr.message?.includes("status"))
      ) {
        // Fallback si la migración aún no se ejecuta en Supabase
        const safeStatus = newStatus === "ajuste_anterior" ? "entregado" : newStatus;
        const notePrefix =
          newStatus === "ajuste_anterior" ? "[Ajuste de pedido anterior] " : "";
        await supabase
          .from("orders")
          .update({
            status: safeStatus,
            internal_notes: `${notePrefix}${order.internal_notes || ""}`.trim(),
          })
          .eq("id", order.id);
      }
    }

    // Actualizar estado local
    order.status = newStatus;
    fallbackOrders.set(order.code, order);

    await sendOrderStatusChangedEmails(order, oldStatus, newStatus);
    await recordAdminAuditLog({
      action: `Cambio de estado: ${oldStatus} → ${newStatus}`,
      entity_type: "pedido",
      entity_id: order.code,
      details: `Pedido ${order.code} (${order.customer_name}) pasó de ${oldStatus} a ${newStatus}`,
    });

    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/inventario");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true };
  } catch (err: any) {
    console.error("Error updating order status:", err);
    return { success: false, error: err.message || "Error al actualizar estado" };
  }
}

export async function updateOrderDetailsAction(
  orderId: string,
  shippingCost: number,
  internalNotes?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const orders = await getAllAdminOrdersAction();
    const order = orders.find((o) => o.id === orderId || o.code === orderId);
    if (!order) return { success: false, error: "Pedido no encontrado" };

    const total = order.subtotal + shippingCost;

    const supabase = createAdminClient();
    if (supabase) {
      await supabase
        .from("orders")
        .update({
          shipping_cost: shippingCost,
          total: total,
          internal_notes: internalNotes || null,
        })
        .eq("id", order.id);
    }

    order.shipping_cost = shippingCost;
    order.total = total;
    order.internal_notes = internalNotes;
    fallbackOrders.set(order.code, order);

    await sendOrderUpdatedAdminEmail(
      order,
      "Se actualizó el costo de envío o las notas internas desde Admin."
    );

    revalidatePath("/admin/pedidos");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function updateFullOrderAction(
  orderId: string,
  input: UpdateOrderInput
): Promise<{ success: boolean; error?: string; order?: Order }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const orders = await getAllAdminOrdersAction();
    const order = orders.find((o) => o.id === orderId || o.code === orderId);
    if (!order) return { success: false, error: "Pedido no encontrado" };

    const supabase = createAdminClient();
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(order.id);

    // 1. Recalculate items and subtotal if order_items are provided
    let newItems = order.order_items || [];
    let subtotal = order.subtotal;

    if (input.order_items) {
      newItems = input.order_items.map((item, idx) => {
        const qty = Math.max(1, Number(item.quantity));
        const price = Number(item.unit_price);
        return {
          id: item.id || `item-${Date.now()}-${idx}`,
          order_id: order.id,
          product_id: item.product_id,
          product_name: item.product_name,
          unit_price: price,
          quantity: qty,
          subtotal: price * qty,
          image_url: item.image_url,
          transferred_to_code: item.transferred_to_code,
          transferred_from_code: item.transferred_from_code,
        };
      });
      // Subtotal solo suma productos activos (los transferidos no suman al cobro de esta orden)
      subtotal = newItems
        .filter((i) => !i.transferred_to_code)
        .reduce((acc, i) => acc + i.subtotal, 0);

      // If connected to Supabase, update order_items table
      if (supabase && isUUID) {
        // Delete old items and insert current items
        await supabase.from("order_items").delete().eq("order_id", order.id);
        if (newItems.length > 0) {
          const insertPayload = newItems.map((i) => ({
            order_id: order.id,
            product_id: i.product_id || null,
            product_name: i.product_name,
            unit_price: i.unit_price,
            quantity: i.quantity,
            subtotal: i.subtotal,
            image_url: i.image_url || null,
            transferred_to_code: i.transferred_to_code || null,
            transferred_from_code: i.transferred_from_code || null,
          }));
          const { error: itemsError } = await supabase.from("order_items").insert(insertPayload);
          if (itemsError && itemsError.message?.includes("transferred")) {
            const cleanPayload = insertPayload.map(({ transferred_to_code, transferred_from_code, ...rest }) => rest);
            await supabase.from("order_items").insert(cleanPayload);
          } else if (itemsError) {
            console.error("Error updating order_items in Supabase:", itemsError);
          }
        }
      }
    }

    const shippingCost = input.shipping_cost !== undefined ? Number(input.shipping_cost) : order.shipping_cost;
    const total = subtotal + shippingCost;
    const oldStatus = order.status;
    const newStatus = input.status || order.status;

    // 2. Update orders table in Supabase
    if (supabase && isUUID) {
      const updatePayload: Record<string, any> = {
        customer_name: input.customer_name ?? order.customer_name,
        customer_phone: input.customer_phone ?? order.customer_phone,
        customer_email: input.customer_email !== undefined ? input.customer_email : order.customer_email,
        customer_id_number: input.customer_id_number !== undefined ? input.customer_id_number : order.customer_id_number,
        city: input.city ?? order.city,
        neighborhood: input.neighborhood ?? order.neighborhood,
        address: input.address ?? order.address,
        notes: input.notes !== undefined ? input.notes : order.notes,
        delivery_method: input.delivery_method ?? order.delivery_method,
        subtotal,
        shipping_cost: shippingCost,
        total,
        status: newStatus,
        internal_notes: input.internal_notes !== undefined ? input.internal_notes : order.internal_notes,
        parent_order_code: input.parent_order_code ?? order.parent_order_code,
        updated_at: new Date().toISOString(),
      };

      let { error: orderError } = await supabase
        .from("orders")
        .update(updatePayload)
        .eq("id", order.id);

      if (orderError && orderError.message?.includes("parent_order_code")) {
        delete updatePayload.parent_order_code;
        const resRetry = await supabase.from("orders").update(updatePayload).eq("id", order.id);
        orderError = resRetry.error;
      }

      if (
        orderError &&
        (orderError.message?.includes("orders_status_check") ||
          orderError.message?.includes("status"))
      ) {
        updatePayload.status = "entregado";
        updatePayload.internal_notes = `[Ajuste de pedido anterior] ${updatePayload.internal_notes || ""}`.trim();
        const { error: retryError } = await supabase
          .from("orders")
          .update(updatePayload)
          .eq("id", order.id);
        if (retryError) throw retryError;
      } else if (orderError) {
        throw orderError;
      }
    }

    // 3. Update local cache
    const updatedOrder: Order = {
      ...order,
      customer_name: input.customer_name ?? order.customer_name,
      customer_phone: input.customer_phone ?? order.customer_phone,
      customer_email: input.customer_email !== undefined ? input.customer_email : order.customer_email,
      customer_id_number: input.customer_id_number !== undefined ? input.customer_id_number : order.customer_id_number,
      city: input.city ?? order.city,
      neighborhood: input.neighborhood ?? order.neighborhood,
      address: input.address ?? order.address,
      notes: input.notes !== undefined ? input.notes : order.notes,
      delivery_method: input.delivery_method ?? order.delivery_method,
      subtotal,
      shipping_cost: shippingCost,
      total,
      status: newStatus,
      internal_notes: input.internal_notes !== undefined ? input.internal_notes : order.internal_notes,
      parent_order_code: input.parent_order_code ?? order.parent_order_code,
      order_items: newItems,
    };

    fallbackOrders.set(order.code, updatedOrder);

    await sendOrderUpdatedAdminEmail(
      updatedOrder,
      "Se editaron productos, datos del cliente o valores del pedido desde Admin."
    );
    if (oldStatus !== newStatus) {
      await sendOrderStatusChangedEmails(updatedOrder, oldStatus, newStatus);
    }

    revalidatePath("/admin/pedidos");
    revalidatePath(`/pedido/${order.code}`);
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, order: updatedOrder };
  } catch (err: any) {
    console.error("Error in updateFullOrderAction:", err);
    return { success: false, error: err.message || "Error al actualizar el pedido" };
  }
}

export async function deleteOrderAction(
  orderId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const orders = await getAllAdminOrdersAction();
    const order = orders.find((o) => o.id === orderId || o.code === orderId);

    const supabase = createAdminClient();
    if (supabase) {
      const targetId = order?.id || orderId;
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);

      if (isUUID) {
        const { error: itemsErr } = await supabase
          .from("order_items")
          .delete()
          .eq("order_id", targetId);
        if (itemsErr) throw itemsErr;

        const { error: orderErr } = await supabase
          .from("orders")
          .delete()
          .eq("id", targetId);
        if (orderErr) throw orderErr;
      } else {
        const targetCode = order?.code || orderId;
        if (targetCode) {
          const { error: codeErr } = await supabase
            .from("orders")
            .delete()
            .eq("code", targetCode);
          if (codeErr) throw codeErr;
        }
      }
    }

    if (order) {
      removeFallbackOrder(order.code);
      removeFallbackOrder(order.id);
    }
    removeFallbackOrder(orderId);
    removeFallbackOrder("ALY-0001");
    removeFallbackOrder("demo-order-1");

    await sendOrderDeletedAdminEmail({
      code: order?.code || orderId,
      customer_name: order?.customer_name,
      customer_phone: order?.customer_phone,
      total: order?.total,
      status: order?.status,
    });
    await recordAdminAuditLog({
      action: "Eliminación de pedido",
      entity_type: "pedido",
      entity_id: order?.code || orderId,
      details: `Se eliminó el pedido ${order?.code || orderId} (${order?.customer_name || "sin cliente"})`,
    });

    revalidatePath("/admin/pedidos");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true };
  } catch (err: any) {
    console.error("Error in deleteOrderAction:", err);
    return { success: false, error: err.message || "Error al eliminar el pedido" };
  }
}

export interface CreateManualOrderItemInput {
  product_id?: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  image_url?: string;
}

export interface CreateManualOrderInput {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  customer_id_number?: string;
  city: string;
  neighborhood: string;
  address: string;
  delivery_method: "envio" | "recoger";
  notes?: string;
  internal_notes?: string;
  status: OrderStatus;
  shipping_cost: number;
  items: CreateManualOrderItemInput[];
}

export async function createManualOrderAction(
  input: CreateManualOrderInput
): Promise<{ success: boolean; error?: string; order?: Order }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    if (!input.customer_name?.trim() || !input.customer_phone?.trim()) {
      return { success: false, error: "Nombre y celular del cliente son requeridos" };
    }
    if (!input.items || input.items.length === 0) {
      return { success: false, error: "Debes incluir al menos un producto en el pedido" };
    }

    const supabase = createAdminClient();

    // 1. Calculate items & subtotals
    const processedItems = input.items.map((i, idx) => {
      const qty = Math.max(1, Number(i.quantity) || 1);
      const price = Math.max(0, Number(i.unit_price) || 0);
      return {
        id: `item-${Date.now()}-${idx}`,
        product_id: i.product_id,
        product_name: i.product_name,
        unit_price: price,
        quantity: qty,
        subtotal: price * qty,
        image_url: i.image_url,
      };
    });

    const subtotal = processedItems.reduce((acc, i) => acc + i.subtotal, 0);
    const shippingCost = Math.max(0, Number(input.shipping_cost) || 0);
    const total = subtotal + shippingCost;

    // 2. Generate next consecutive code (ALY-0001, ALY-0002...)
    let nextCode = "ALY-0001";
    if (supabase) {
      const { data: latest } = await supabase
        .from("orders")
        .select("code")
        .order("created_at", { ascending: false })
        .limit(1);

      if (latest && latest.length > 0 && latest[0]?.code) {
        const match = latest[0].code.match(/ALY-(\d+)/);
        if (match) {
          const num = parseInt(match[1], 10) + 1;
          nextCode = `ALY-${String(num).padStart(4, "0")}`;
        }
      }
    } else {
      const orders = Array.from(fallbackOrders.values());
      if (orders.length > 0) {
        const nums = orders
          .map((o) => {
            const m = o.code.match(/ALY-(\d+)/);
            return m ? parseInt(m[1], 10) : 0;
          })
          .filter(Boolean);
        const max = nums.length > 0 ? Math.max(...nums) : 0;
        nextCode = `ALY-${String(max + 1).padStart(4, "0")}`;
      }
    }

    const publicToken = crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).substring(2) + Date.now().toString(36);
    let finalId = `order-${Date.now()}`;

    // 3. Insert into Supabase
    if (supabase) {
      const isHistoricalAdjust = input.status === "ajuste_anterior";
      const defaultNotes = isHistoricalAdjust
        ? "Ajuste de pedido anterior (Histórico ya facturado)"
        : "Pedido manual creado desde panel administrativo";

      const orderPayload = {
        code: nextCode,
        public_token: publicToken,
        customer_name: input.customer_name.trim(),
        customer_phone: input.customer_phone.trim(),
        customer_email: input.customer_email?.trim() || null,
        customer_id_number: input.customer_id_number?.trim() || null,
        city: input.city.trim() || "Bogotá",
        neighborhood: input.neighborhood.trim() || "General",
        address: input.address.trim() || "Entrega acordada",
        delivery_method: input.delivery_method || "envio",
        notes: input.notes?.trim() || null,
        internal_notes: input.internal_notes?.trim() || defaultNotes,
        status: input.status || "pendiente",
        subtotal,
        shipping_cost: shippingCost,
        total,
      };

      let insertedOrder: any = null;
      const { data: resOrder, error: orderError } = await supabase
        .from("orders")
        .insert(orderPayload)
        .select()
        .single();

      if (!orderError && resOrder) {
        insertedOrder = resOrder;
      } else {
        // Fallback seguro por si la restricción CHECK de status o las columnas nuevas no están en Supabase
        const isStatusConstraint =
          orderError?.message?.includes("orders_status_check") ||
          orderError?.message?.includes("status");

        const fallbackStatus =
          isStatusConstraint && isHistoricalAdjust ? "entregado" : (input.status || "pendiente");
        const fallbackNote =
          isStatusConstraint && isHistoricalAdjust
            ? `[Ajuste de pedido anterior] ${orderPayload.internal_notes}`.trim()
            : orderPayload.internal_notes;

        const safePayload: Record<string, any> = {
          ...orderPayload,
          status: fallbackStatus,
          internal_notes: fallbackNote,
        };

        const { customer_email, customer_id_number, ...safeColumns } = safePayload;
        const { data: safeOrder, error: safeError } = await supabase
          .from("orders")
          .insert(safeColumns)
          .select()
          .single();

        if (safeError) throw safeError;
        insertedOrder = safeOrder;
      }
      finalId = insertedOrder.id;

      // Insert order items
      const itemsPayload = processedItems.map((item) => ({
        order_id: finalId,
        product_id: item.product_id || null,
        product_name: item.product_name,
        unit_price: item.unit_price,
        quantity: item.quantity,
        subtotal: item.subtotal,
        image_url: item.image_url || null,
      }));

      const { error: itemsError } = await supabase.from("order_items").insert(itemsPayload);
      if (itemsError) {
        console.error("Error inserting manual order items:", itemsError);
      }
    }

    // 4. If status is 'confirmado', discount stock from inventory
    if (input.status === "confirmado") {
      const allProducts = await getAllAdminProducts();
      for (const item of processedItems) {
        if (item.product_id) {
          const product = allProducts.find((p) => p.id === item.product_id);
          if (product) {
            const nextStock = Math.max(0, product.stock - item.quantity);
            await updateProductStockAction(
              product.id,
              nextStock,
              `Venta pedido manual ${nextCode}`,
              "salida"
            );
          }
        }
      }
    }

    const createdOrder: Order = {
      id: finalId,
      code: nextCode,
      public_token: publicToken,
      customer_name: input.customer_name.trim(),
      customer_phone: input.customer_phone.trim(),
      customer_email: input.customer_email?.trim() || undefined,
      customer_id_number: input.customer_id_number?.trim() || undefined,
      city: input.city.trim() || "Bogotá",
      neighborhood: input.neighborhood.trim() || "General",
      address: input.address.trim() || "Entrega acordada",
      delivery_method: input.delivery_method || "envio",
      notes: input.notes?.trim() || undefined,
      internal_notes: input.internal_notes?.trim() || "Pedido manual creado desde panel administrativo",
      status: input.status || "pendiente",
      subtotal,
      shipping_cost: shippingCost,
      total,
      created_at: new Date().toISOString(),
      order_items: processedItems.map((i) => ({ ...i, order_id: finalId })),
    };

    saveFallbackOrder(createdOrder);

    // Registrar SIEMPRE al cliente en la base de datos publicitaria (Automático)
    await recordOrderCustomerInternal({
      id_number: input.customer_id_number?.trim() || `CC-${input.customer_phone.trim()}`,
      name: input.customer_name.trim(),
      email: input.customer_email?.trim() || "",
      phone: input.customer_phone.trim(),
      city: input.city.trim() || "Bogotá",
      neighborhood: input.neighborhood?.trim(),
      address: input.address?.trim(),
      total,
    });

    await sendNewOrderEmails(createdOrder);

    revalidatePath("/admin/pedidos");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    revalidatePath(`/pedido/${nextCode}`);
    revalidatePath("/");

    return { success: true, order: createdOrder };
  } catch (err: any) {
    console.error("Error in createManualOrderAction:", err);
    return { success: false, error: err.message || "Error al crear el pedido manual" };
  }
}

export interface TransferItemSelection {
  itemId: string;
  quantityToTransfer: number;
}

export interface SplitOrderInput {
  originalOrderId: string;
  itemsToTransfer: TransferItemSelection[];
  newOrderShippingCost?: number;
  newOrderNotes?: string;
  isAlreadyPaid?: boolean;
}

/**
 * Despacho Parcial: Transfiere productos pendientes de un pedido original a un nuevo pedido hijo.
 * - En la orden original: los productos transferidos se marcan con transferred_to_code y no suman al subtotal.
 * - En la nueva orden: se crea con estado "pendiente" (sin duplicar descuento de stock) y referenciando a la orden padre.
 */
export async function splitOrderAction(
  input: SplitOrderInput
): Promise<{ success: boolean; error?: string; originalOrder?: Order; newOrder?: Order }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const orders = await getAllAdminOrdersAction();
    const originalOrder = orders.find(
      (o) => o.id === input.originalOrderId || o.code === input.originalOrderId
    );

    if (!originalOrder) {
      return { success: false, error: "Pedido original no encontrado" };
    }

    if (!input.itemsToTransfer || input.itemsToTransfer.length === 0) {
      return { success: false, error: "Debes seleccionar al menos un producto para transferir" };
    }

    const supabase = createAdminClient();

    // 1. Determinar el consecutivo para la nueva orden (ej: ALY-0005)
    let nextCode = "ALY-0001";
    if (supabase) {
      const { data: latest } = await supabase
        .from("orders")
        .select("code")
        .order("created_at", { ascending: false })
        .limit(1);

      if (latest && latest.length > 0 && latest[0]?.code) {
        const match = latest[0].code.match(/ALY-(\d+)/);
        if (match) {
          const num = parseInt(match[1], 10) + 1;
          nextCode = `ALY-${String(num).padStart(4, "0")}`;
        }
      }
    } else {
      const allOrd = Array.from(fallbackOrders.values());
      const nums = allOrd
        .map((o) => {
          const m = o.code.match(/ALY-(\d+)/);
          return m ? parseInt(m[1], 10) : 0;
        })
        .filter(Boolean);
      const max = nums.length > 0 ? Math.max(...nums) : 0;
      nextCode = `ALY-${String(max + 1).padStart(4, "0")}`;
    }

    // 2. Procesar los ítems
    const currentItems = [...(originalOrder.order_items || [])];
    const updatedOriginalItems: any[] = [];
    const newOrderItems: any[] = [];

    const newOrderId = `order-${Date.now()}`;
    const publicToken = crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, "")
      : Math.random().toString(36).substring(2) + Date.now().toString(36);

    for (const item of currentItems) {
      const transferSel = input.itemsToTransfer.find(
        (t) => t.itemId === item.id || (t.itemId === item.product_id && item.product_id)
      );

      if (!transferSel || transferSel.quantityToTransfer <= 0 || item.transferred_to_code) {
        // No se transfiere o ya estaba transferido previamente
        updatedOriginalItems.push(item);
        continue;
      }

      const qtyToTransfer = Math.min(item.quantity, transferSel.quantityToTransfer);

      if (qtyToTransfer === item.quantity) {
        // Toda la línea se transfiere
        updatedOriginalItems.push({
          ...item,
          transferred_to_code: nextCode,
        });

        newOrderItems.push({
          id: `item-${Date.now()}-${newOrderItems.length}`,
          order_id: newOrderId,
          product_id: item.product_id,
          product_name: item.product_name,
          unit_price: item.unit_price,
          quantity: qtyToTransfer,
          subtotal: item.unit_price * qtyToTransfer,
          image_url: item.image_url,
          transferred_from_code: originalOrder.code,
        });
      } else {
        // División parcial de cantidad: una parte queda en original y otra se transfiere
        const remainingQty = item.quantity - qtyToTransfer;

        // Ítem que se queda activo en la orden original
        updatedOriginalItems.push({
          ...item,
          quantity: remainingQty,
          subtotal: item.unit_price * remainingQty,
        });

        // Ítem histórico tachado en la orden original
        updatedOriginalItems.push({
          id: `item-${Date.now()}-split-${updatedOriginalItems.length}`,
          order_id: originalOrder.id,
          product_id: item.product_id,
          product_name: item.product_name,
          unit_price: item.unit_price,
          quantity: qtyToTransfer,
          subtotal: item.unit_price * qtyToTransfer,
          image_url: item.image_url,
          transferred_to_code: nextCode,
        });

        // Ítem en el nuevo pedido
        newOrderItems.push({
          id: `item-${Date.now()}-${newOrderItems.length}`,
          order_id: newOrderId,
          product_id: item.product_id,
          product_name: item.product_name,
          unit_price: item.unit_price,
          quantity: qtyToTransfer,
          subtotal: item.unit_price * qtyToTransfer,
          image_url: item.image_url,
          transferred_from_code: originalOrder.code,
        });
      }
    }

    if (newOrderItems.length === 0) {
      return { success: false, error: "No se seleccionaron productos válidos para transferir" };
    }

    // 3. Recalcular la orden original (solo suman ítems NO transferidos)
    const originalSubtotal = updatedOriginalItems
      .filter((i) => !i.transferred_to_code)
      .reduce((acc, i) => acc + i.subtotal, 0);
    const originalTotal = originalSubtotal + originalOrder.shipping_cost;

    const originalNoteTag = `[Despacho parcial: Se transfirieron productos al pedido ${nextCode}]`;
    const updatedOriginalNotes = originalOrder.internal_notes
      ? `${originalOrder.internal_notes}\n${originalNoteTag}`
      : originalNoteTag;

    // 4. Calcular totales del nuevo pedido
    const newSubtotal = newOrderItems.reduce((acc, i) => acc + i.subtotal, 0);
    const newShippingCost = Math.max(0, Number(input.newOrderShippingCost) || 0);
    const newTotal = newSubtotal + newShippingCost;

    const paidInfo = input.isAlreadyPaid
      ? " • Cobro al cliente: $0 (Ya cancelado en pedido inicial)"
      : "";
    const newInternalNotes = `[Despacho parcial complementario transferido desde pedido ${originalOrder.code}]${paidInfo}${
      input.newOrderNotes ? ` • ${input.newOrderNotes}` : ""
    }`.trim();

    // 5. Estructurar orden original actualizada
    const updatedOriginalOrder: Order = {
      ...originalOrder,
      subtotal: originalSubtotal,
      total: originalTotal,
      internal_notes: updatedOriginalNotes,
      order_items: updatedOriginalItems,
    };

    // 6. Estructurar nueva orden creada
    const createdNewOrder: Order = {
      id: newOrderId,
      code: nextCode,
      public_token: publicToken,
      customer_name: originalOrder.customer_name,
      customer_phone: originalOrder.customer_phone,
      customer_email: originalOrder.customer_email,
      customer_id_number: originalOrder.customer_id_number,
      city: originalOrder.city,
      neighborhood: originalOrder.neighborhood,
      address: originalOrder.address,
      delivery_method: originalOrder.delivery_method,
      notes: originalOrder.notes,
      internal_notes: newInternalNotes,
      status: "pendiente",
      subtotal: newSubtotal,
      shipping_cost: newShippingCost,
      total: newTotal,
      parent_order_code: originalOrder.code,
      created_at: new Date().toISOString(),
      order_items: newOrderItems,
    };

    // 7. Persistir en Supabase
    if (supabase) {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(originalOrder.id);

      // 7.1 Actualizar orden original en Supabase
      if (isUUID) {
        await supabase
          .from("orders")
          .update({
            subtotal: originalSubtotal,
            total: originalTotal,
            internal_notes: updatedOriginalNotes,
            updated_at: new Date().toISOString(),
          })
          .eq("id", originalOrder.id);

        await supabase.from("order_items").delete().eq("order_id", originalOrder.id);

        const origPayload = updatedOriginalItems.map((i) => ({
          order_id: originalOrder.id,
          product_id: i.product_id || null,
          product_name: i.product_name,
          unit_price: i.unit_price,
          quantity: i.quantity,
          subtotal: i.subtotal,
          image_url: i.image_url || null,
          transferred_to_code: i.transferred_to_code || null,
          transferred_from_code: i.transferred_from_code || null,
        }));

        const { error: errOrigItems } = await supabase.from("order_items").insert(origPayload);
        if (errOrigItems && errOrigItems.message?.includes("transferred")) {
          const safeOrig = origPayload.map(({ transferred_to_code, transferred_from_code, ...rest }) => rest);
          await supabase.from("order_items").insert(safeOrig);
        }
      }

      // 7.2 Insertar nueva orden en Supabase
      const newOrderPayload: any = {
        code: nextCode,
        public_token: publicToken,
        customer_name: originalOrder.customer_name,
        customer_phone: originalOrder.customer_phone,
        customer_email: originalOrder.customer_email || null,
        customer_id_number: originalOrder.customer_id_number || null,
        city: originalOrder.city,
        neighborhood: originalOrder.neighborhood,
        address: originalOrder.address,
        delivery_method: originalOrder.delivery_method,
        notes: originalOrder.notes || null,
        internal_notes: newInternalNotes,
        status: "pendiente",
        subtotal: newSubtotal,
        shipping_cost: newShippingCost,
        total: newTotal,
        parent_order_code: originalOrder.code,
      };

      let insertedId = newOrderId;
      const { data: resNew, error: errNew } = await supabase
        .from("orders")
        .insert(newOrderPayload)
        .select()
        .single();

      if (!errNew && resNew) {
        insertedId = resNew.id;
        createdNewOrder.id = resNew.id;
      } else if (errNew && errNew.message?.includes("parent_order_code")) {
        delete newOrderPayload.parent_order_code;
        const { data: resRetry } = await supabase.from("orders").insert(newOrderPayload).select().single();
        if (resRetry) {
          insertedId = resRetry.id;
          createdNewOrder.id = resRetry.id;
        }
      }

      const newItemsPayload = newOrderItems.map((i) => ({
        order_id: insertedId,
        product_id: i.product_id || null,
        product_name: i.product_name,
        unit_price: i.unit_price,
        quantity: i.quantity,
        subtotal: i.subtotal,
        image_url: i.image_url || null,
        transferred_to_code: null,
        transferred_from_code: originalOrder.code,
      }));

      const { error: errNewItems } = await supabase.from("order_items").insert(newItemsPayload);
      if (errNewItems && errNewItems.message?.includes("transferred")) {
        const safeNew = newItemsPayload.map(({ transferred_to_code, transferred_from_code, ...rest }) => rest);
        await supabase.from("order_items").insert(safeNew);
      }
    }

    // 8. Persistir en almacenamiento local (fallback)
    saveFallbackOrder(updatedOriginalOrder);
    saveFallbackOrder(createdNewOrder);

    revalidatePath("/admin/pedidos");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    revalidatePath(`/pedido/${originalOrder.code}`);
    revalidatePath(`/pedido/${nextCode}`);

    return {
      success: true,
      originalOrder: updatedOriginalOrder,
      newOrder: createdNewOrder,
    };
  } catch (err: any) {
    console.error("Error in splitOrderAction:", err);
    return { success: false, error: err.message || "Error al dividir el pedido" };
  }
}

/**
 * Deshace la transferencia de un producto en la orden original devolviéndolo a estado activo
 */
export async function revertItemTransferAction(
  originalOrderId: string,
  itemId: string
): Promise<{ success: boolean; error?: string; order?: Order }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    const orders = await getAllAdminOrdersAction();
    const order = orders.find((o) => o.id === originalOrderId || o.code === originalOrderId);
    if (!order) return { success: false, error: "Pedido no encontrado" };

    const items = (order.order_items || []).map((i) => {
      if (i.id === itemId) {
        return {
          ...i,
          transferred_to_code: undefined,
        };
      }
      return i;
    });

    const activeItems = items.filter((i) => !i.transferred_to_code);
    const subtotal = activeItems.reduce((acc, i) => acc + i.subtotal, 0);

    const res = await updateFullOrderAction(order.id, {
      order_items: items,
      shipping_cost: order.shipping_cost,
    });

    return res;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}


