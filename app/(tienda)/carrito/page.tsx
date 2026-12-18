import type { Metadata } from "next";
import { CartView } from "@/components/tienda/CartView";
import { PersonalizedRecommendations } from "@/components/tienda/PersonalizedRecommendations";
import { getProductsByCategory } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Mi Carrito de Compras",
  description:
    "Revisa los productos en tu carrito y continúa con tu pedido por WhatsApp en alyshop.",
  robots: {
    index: false,
    follow: true,
  },
};

export default async function CartPage() {
  const { products } = await getProductsByCategory("todos");

  return (
    <div className="space-y-8 pb-10">
      <CartView />
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8">
        <PersonalizedRecommendations
          catalogProducts={products}
          showRecentlyViewed
          maxItems={4}
        />
      </div>
    </div>
  );
}
