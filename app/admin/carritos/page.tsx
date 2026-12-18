import { getAbandonedCartsAction } from "@/app/actions/abandoned-carts";
import { AbandonedCartsAdminView } from "@/components/admin/AbandonedCartsAdminView";

export const dynamic = "force-dynamic";

export default async function AdminAbandonedCartsPage() {
  const { carts, error } = await getAbandonedCartsAction();

  return (
    <AbandonedCartsAdminView initialCarts={carts} migrationError={error} />
  );
}
