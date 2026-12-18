import type { Metadata } from "next";
import { AdminLayoutClient } from "@/components/admin/AdminLayoutClient";
import { getAdminSettingsAction } from "@/app/actions/settings";
import { getAdminShellDataAction } from "@/app/actions/admin-overview";

export const metadata: Metadata = {
  title: "Panel Admin | alyshop",
  description: "Panel de administración y gestión para alyshop.",
};

export const dynamic = "force-dynamic";

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, shellData] = await Promise.all([
    getAdminSettingsAction(),
    getAdminShellDataAction(),
  ]);

  return (
    <AdminLayoutClient
      logoUrl={settings.logo_url}
      storeName={settings.name}
      shellData={shellData}
    >
      {children}
    </AdminLayoutClient>
  );
}
