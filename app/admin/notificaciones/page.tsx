import type { Metadata } from "next";
import { getPushDashboardDataAction } from "@/app/actions/notifications";
import { getAllAdminProducts } from "@/app/actions/products";
import { NotificationsAdminView } from "@/components/admin/NotificationsAdminView";

export const metadata: Metadata = {
  title: "Notificaciones Push | Admin alyshop",
  description: "Envía alertas promocionales a los celulares con la app alyshop.",
};

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const [data, products] = await Promise.all([
    getPushDashboardDataAction(),
    getAllAdminProducts(),
  ]);

  return <NotificationsAdminView initialData={data} products={products} />;
}
