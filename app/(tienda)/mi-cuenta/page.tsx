import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { CustomerProfileView } from "@/components/tienda/CustomerProfileView";

export const metadata: Metadata = {
  title: "Mi Cuenta",
  description: "Administra tu perfil de compras, dirección de entrega y pedidos en alyshop.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function MiCuentaPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-4 py-16 flex justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#F472A8]" />
        </div>
      }
    >
      <CustomerProfileView />
    </Suspense>
  );
}
