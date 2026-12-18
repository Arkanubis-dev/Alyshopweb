import {
  getAllCouponsAction,
  getFlashDealsConfigAction,
} from "@/app/actions/coupons";
import { getAllAdminProducts } from "@/app/actions/products";
import { CouponsAdminView } from "@/components/admin/CouponsAdminView";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  const [coupons, flashConfig, products] = await Promise.all([
    getAllCouponsAction(),
    getFlashDealsConfigAction(),
    getAllAdminProducts(),
  ]);

  return (
    <CouponsAdminView
      initialCoupons={coupons}
      initialFlashConfig={flashConfig}
      allProducts={products}
    />
  );
}
