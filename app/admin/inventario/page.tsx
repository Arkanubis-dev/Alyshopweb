import type { Metadata } from "next";
import { getAllAdminProducts } from "@/app/actions/products";
import {
  getInventoryMovementsAction,
  getSuppliersAction,
} from "@/app/actions/inventory";
import { getAllAdminOrdersAction } from "@/app/actions/orders";
import { getAdminAuditLogsAction } from "@/app/actions/admin-overview";
import { InventoryView } from "@/components/admin/InventoryView";

export const metadata: Metadata = {
  title: "Control de Inventario | Admin alyshop",
  description:
    "Monitoreo inteligente, predicción de agotamiento, conteo físico, proveedores y kárdex para alyshop.",
};

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams?: Promise<{ filter?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const [products, movements, orders, suppliers, auditLogs] = await Promise.all([
    getAllAdminProducts(),
    getInventoryMovementsAction(),
    getAllAdminOrdersAction(),
    getSuppliersAction(),
    getAdminAuditLogsAction(),
  ]);

  return (
    <InventoryView
      initialProducts={products}
      initialMovements={movements}
      initialOrders={orders}
      initialSuppliers={suppliers}
      initialAuditLogs={auditLogs}
      initialFilter={sp.filter}
    />
  );
}
