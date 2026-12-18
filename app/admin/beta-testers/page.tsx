import type { Metadata } from "next";
import { getAllAdminBetaTestersAction } from "@/app/actions/beta-testers";
import { BetaTestersAdminView } from "@/components/admin/BetaTestersAdminView";

export const metadata: Metadata = {
  title: "Beta Testers App | Admin alyshop",
  description: "Gestiona inscritos de prueba cerrada Google Play y envía enlaces.",
};

export const dynamic = "force-dynamic";

export default async function AdminBetaTestersPage() {
  const { testers, error } = await getAllAdminBetaTestersAction();
  return (
    <BetaTestersAdminView initialTesters={testers} errorMessage={error} />
  );
}
