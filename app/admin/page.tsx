import { Metadata } from "next";
import { getAllAdminOrdersAction } from "@/app/actions/orders";
import { getAllAdminProducts } from "@/app/actions/products";
import { getAllCouponsAction } from "@/app/actions/coupons";
import { getAbandonedCartsAction } from "@/app/actions/abandoned-carts";
import { getAllAdminReviewsAction } from "@/app/actions/reviews";
import { getPushDashboardDataAction } from "@/app/actions/notifications";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const metadata: Metadata = {
  title: "Dashboard y Estadísticas | Admin Alyshop",
  description:
    "Monitoreo de ventas, inversión vs ganancia, tendencias, envíos, inventario y canales de crecimiento en Alyshop",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [orders, products, coupons, cartsRes, reviewsRes, pushData] =
    await Promise.all([
      getAllAdminOrdersAction(),
      getAllAdminProducts(),
      getAllCouponsAction(),
      getAbandonedCartsAction(),
      getAllAdminReviewsAction(),
      getPushDashboardDataAction(),
    ]);

  return (
    <AdminDashboardView
      initialOrders={orders}
      initialProducts={products}
      initialCoupons={coupons}
      initialAbandonedCarts={cartsRes.carts}
      initialReviews={reviewsRes.reviews}
      initialPushData={pushData}
    />
  );
}
