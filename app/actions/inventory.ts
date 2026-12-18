"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { InventoryMovement, SupplierRecord } from "@/types";
import { getAllAdminProducts } from "./products";
import { sendLowStockAlertEmail } from "@/lib/email";
import { checkIsAdmin, requireAdmin } from "./auth";
import { recordAdminAuditLog } from "@/lib/audit-log";

// Fallback in-memory movements store
const globalForMovements = global as unknown as { adminMovements: InventoryMovement[] };
const adminMovementsStore =
  globalForMovements.adminMovements || [
    {
      id: "mov-demo-1",
      product_id: "prod-1",
      product_name: "Termo de acero inoxidable 500 ml",
      type: "entrada",
      quantity: 10,
      reason: "Recepción de mercancía proveedor inicial",
      created_at: new Date(Date.now() - 3600000 * 24 * 3).toISOString(),
    },
    {
      id: "mov-demo-2",
      product_id: "prod-2",
      product_name: "Set de recipientes herméticos x5",
      type: "salida",
      quantity: 2,
      reason: "Venta directa pedido ALY-0001",
      order_id: "demo-order-1",
      created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
  ];

if (process.env.NODE_ENV !== "production") {
  globalForMovements.adminMovements = adminMovementsStore;
}

export async function getInventoryMovementsAction(
  productId?: string
): Promise<InventoryMovement[]> {
  await requireAdmin();
  try {
    const supabase = createAdminClient();
    if (supabase) {
      let query = supabase
        .from("inventory_movements")
        .select(`
          *,
          products (name)
        `)
        .order("created_at", { ascending: false });

      if (productId) {
        query = query.eq("product_id", productId);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        return data.map((m: any) => ({
          id: m.id,
          product_id: m.product_id,
          product_name: m.products?.name || "Producto",
          type: m.type,
          quantity: m.quantity,
          reason: m.reason,
          order_id: m.order_id,
          created_by: m.created_by,
          created_at: m.created_at,
        }));
      }
    }

    if (productId) {
      return adminMovementsStore.filter((m) => m.product_id === productId);
    }
    return adminMovementsStore;
  } catch (err) {
    console.error("Error fetching inventory movements:", err);
    return adminMovementsStore;
  }
}

export async function updateProductStockAction(
  productId: string,
  newStock: number,
  reason: string,
  type: "entrada" | "salida" | "ajuste" | "devolucion" = "ajuste"
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!(await checkIsAdmin())) {
      return { success: false, error: "Acceso no autorizado." };
    }
    if (newStock < 0) {
      return { success: false, error: "El stock no puede ser negativo" };
    }

    const products = await getAllAdminProducts();
    const product = products.find((p) => p.id === productId);
    if (!product) return { success: false, error: "Producto no encontrado" };

    const currentStock = product.stock;
    const diff = newStock - currentStock;
    const movementQty = Math.abs(diff);

    const supabase = createAdminClient();
    if (supabase) {
      // 1. Update product stock
      const { error: stockErr } = await supabase
        .from("products")
        .update({ stock: newStock })
        .eq("id", productId);
      if (stockErr) throw stockErr;

      // 2. Insert movement
      await supabase.from("inventory_movements").insert({
        product_id: productId,
        type: type,
        quantity: movementQty,
        reason: reason || `Ajuste manual de ${currentStock} a ${newStock}`,
      });
    }

    // Local fallback update
    product.stock = newStock;
    adminMovementsStore.unshift({
      id: `mov-${Date.now()}`,
      product_id: productId,
      product_name: product.name,
      type: type,
      quantity: movementQty,
      reason: reason || `Ajuste de inventario de ${currentStock} a ${newStock}`,
      created_at: new Date().toISOString(),
    });

    // Avisar por correo solo al cruzar el umbral de stock bajo (<= 3) o agotarse (= 0)
    if ((currentStock > 3 && newStock <= 3) || (currentStock > 0 && newStock === 0)) {
      await sendLowStockAlertEmail({
        productName: product.name,
        previousStock: currentStock,
        newStock,
        reason: reason || `Ajuste de inventario de ${currentStock} a ${newStock}`,
      });
    }

    revalidatePath("/admin/inventario");
    revalidatePath("/admin/productos");
    revalidatePath("/(tienda)", "page");
    return { success: true };
  } catch (err: any) {
    console.error("Error updating stock:", err);
    return { success: false, error: err.message || "Error al actualizar stock" };
  }
}

const SUPPLIERS_SETTINGS_KEY = "admin_suppliers";

export async function batchUpdateProductStockAction(
  updates: { productId: string; newStock: number; reason?: string }[]
): Promise<{ success: boolean; updatedCount?: number; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  if (!updates || updates.length === 0) {
    return { success: false, error: "No hay cambios de conteo para guardar." };
  }

  let updatedCount = 0;
  for (const item of updates) {
    const safeStock = Math.max(0, Math.floor(Number(item.newStock) || 0));
    const res = await updateProductStockAction(
      item.productId,
      safeStock,
      item.reason || "Conteo físico masivo de bodega",
      "ajuste"
    );
    if (res.success) updatedCount++;
  }

  await recordAdminAuditLog({
    action: "Conteo físico masivo",
    entity_type: "inventario",
    details: `Se actualizaron ${updatedCount} productos en conteo físico`,
  });

  return { success: true, updatedCount };
}

export async function updateProductCostQuickAction(
  productId: string,
  newCost: number
): Promise<{ success: boolean; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const safeCost = Math.max(0, Math.round(Number(newCost) || 0));
  const supabase = createAdminClient();
  if (supabase) {
    const { error } = await supabase
      .from("products")
      .update({ cost: safeCost })
      .eq("id", productId);
    if (error) return { success: false, error: error.message };
  }

  await recordAdminAuditLog({
    action: "Actualización de costo",
    entity_type: "producto",
    entity_id: productId,
    details: `Costo unitario actualizado a $${safeCost.toLocaleString("es-CO")}`,
  });

  revalidatePath("/admin/inventario");
  revalidatePath("/admin/productos");
  revalidatePath("/admin");
  return { success: true };
}

export async function getSuppliersAction(): Promise<SupplierRecord[]> {
  await requireAdmin();
  try {
    const admin = createAdminClient();
    if (!admin) return [];
    const { data } = await admin
      .from("settings")
      .select("value")
      .eq("key", SUPPLIERS_SETTINGS_KEY)
      .maybeSingle();

    const list = (data?.value as { suppliers?: SupplierRecord[] } | null)?.suppliers;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function saveSupplierAction(input: {
  name: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  city?: string;
  notes?: string;
}): Promise<{ success: boolean; supplier?: SupplierRecord; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  if (!input.name?.trim()) {
    return { success: false, error: "El nombre del proveedor es obligatorio." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const current = await getSuppliersAction();
  const created: SupplierRecord = {
    id: `sup-${Date.now()}`,
    name: input.name.trim(),
    contact_name: input.contact_name?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    email: input.email?.trim() || undefined,
    city: input.city?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    created_at: new Date().toISOString(),
  };

  const { error } = await admin.from("settings").upsert(
    {
      key: SUPPLIERS_SETTINGS_KEY,
      value: { suppliers: [created, ...current] },
    },
    { onConflict: "key" }
  );

  if (error) return { success: false, error: error.message };

  await recordAdminAuditLog({
    action: "Registro de proveedor",
    entity_type: "inventario",
    entity_id: created.id,
    details: `Proveedor "${created.name}" registrado`,
  });

  revalidatePath("/admin/inventario");
  return { success: true, supplier: created };
}

export async function deleteSupplierAction(
  supplierId: string
): Promise<{ success: boolean; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const current = await getSuppliersAction();
  const updated = current.filter((s) => s.id !== supplierId);

  const { error } = await admin.from("settings").upsert(
    {
      key: SUPPLIERS_SETTINGS_KEY,
      value: { suppliers: updated },
    },
    { onConflict: "key" }
  );

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/inventario");
  return { success: true };
}

export async function registerPurchaseRestockAction(input: {
  productId: string;
  quantity: number;
  unitCost?: number;
  supplierName?: string;
  notes?: string;
}): Promise<{ success: boolean; newStock?: number; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const qty = Math.max(1, Math.floor(Number(input.quantity) || 0));
  const products = await getAllAdminProducts();
  const product = products.find((p) => p.id === input.productId);
  if (!product) return { success: false, error: "Producto no encontrado." };

  const nextStock = product.stock + qty;
  const reasonParts = [`Reposición +${qty} un.`];
  if (input.supplierName?.trim()) reasonParts.push(`Proveedor: ${input.supplierName.trim()}`);
  if (input.notes?.trim()) reasonParts.push(input.notes.trim());

  const stockRes = await updateProductStockAction(
    input.productId,
    nextStock,
    reasonParts.join(" • "),
    "entrada"
  );
  if (!stockRes.success) return stockRes;

  if (input.unitCost != null && input.unitCost > 0) {
    await updateProductCostQuickAction(input.productId, input.unitCost);
  }

  await recordAdminAuditLog({
    action: "Compra / Reposición de stock",
    entity_type: "inventario",
    entity_id: product.id,
    details: `${product.name}: +${qty} un. (nuevo stock: ${nextStock})${input.supplierName ? ` • ${input.supplierName}` : ""}`,
  });

  return { success: true, newStock: nextStock };
}
