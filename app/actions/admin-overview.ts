"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { AdminAuditEntry, AdminShellData, OrderStatus } from "@/types";
import { checkIsAdmin, requireAdmin } from "./auth";
import { fetchAdminAuditLogs } from "@/lib/audit-log";

export async function getAdminAuditLogsAction(): Promise<AdminAuditEntry[]> {
  await requireAdmin();
  return fetchAdminAuditLogs();
}

export async function getAdminShellDataAction(): Promise<AdminShellData> {
  const empty: AdminShellData = {
    badges: {
      pendingOrders: 0,
      lowStockCount: 0,
      pendingCarts: 0,
      unansweredReviews: 0,
      pendingBetaTesters: 0,
    },
    quickOrders: [],
    quickProducts: [],
    quickCustomers: [],
  };

  if (!(await checkIsAdmin())) {
    return empty;
  }

  const admin = createAdminClient();
  if (!admin) return empty;

  try {
    const [
      ordersRes,
      pendingOrdersRes,
      productsRes,
      cartsRes,
      reviewsRes,
      betaRes,
      customersRes,
    ] = await Promise.all([
      admin
        .from("orders")
        .select("id, code, customer_name, customer_phone, total, status")
        .order("created_at", { ascending: false })
        .limit(80),
      admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "pendiente"),
      admin
        .from("products")
        .select("id, name, sku, stock, low_stock_threshold, price")
        .order("name", { ascending: true })
        .limit(200),
      admin
        .from("abandoned_carts")
        .select("id", { count: "exact", head: true })
        .eq("recovered", false)
        .gt("subtotal", 0),
      admin.from("product_reviews").select("id, is_approved").limit(200),
      admin.from("beta_testers").select("id").limit(200),
      admin
        .from("customers")
        .select("id, name, id_number, phone, email")
        .order("created_at", { ascending: false })
        .limit(120),
    ]);

    const orders = (ordersRes.data || []) as Array<{
      id: string;
      code: string;
      customer_name: string;
      customer_phone: string;
      total: number;
      status: OrderStatus;
    }>;

    const products = (productsRes.data || []) as Array<{
      id: string;
      name: string;
      sku?: string | null;
      stock: number;
      low_stock_threshold?: number | null;
      price: number;
    }>;

    const pendingOrders =
      pendingOrdersRes.count ??
      orders.filter((o) => o.status === "pendiente").length;
    const lowStockCount = products.filter(
      (p) => Number(p.stock) <= Number(p.low_stock_threshold ?? 3)
    ).length;

    const hiddenReviews = (reviewsRes.data || []).filter(
      (r: { is_approved?: boolean | null }) => r.is_approved === false
    ).length;

    return {
      badges: {
        pendingOrders,
        lowStockCount,
        pendingCarts: cartsRes.count ?? 0,
        unansweredReviews: hiddenReviews,
        pendingBetaTesters: (betaRes.data || []).length,
      },
      quickOrders: orders.map((o) => ({
        id: String(o.id),
        code: String(o.code),
        customer_name: String(o.customer_name || ""),
        customer_phone: String(o.customer_phone || ""),
        total: Number(o.total) || 0,
        status: o.status,
      })),
      quickProducts: products.map((p) => ({
        id: String(p.id),
        name: String(p.name || ""),
        sku: p.sku ? String(p.sku) : undefined,
        stock: Number(p.stock) || 0,
        price: Number(p.price) || 0,
      })),
      quickCustomers: (customersRes.data || []).map(
        (c: Record<string, unknown>) => ({
          id: String(c.id),
          name: String(c.name || ""),
          id_number: String(c.id_number || ""),
          phone: String(c.phone || ""),
          email: String(c.email || ""),
        })
      ),
    };
  } catch {
    return empty;
  }
}
