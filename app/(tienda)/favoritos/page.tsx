import type { Metadata } from "next";
import { getAllActiveProducts } from "@/lib/supabase/queries";
import { FavoritesView } from "@/components/tienda/FavoritesView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mis Favoritos",
  description: "Revisa y administra los artículos que has guardado en alyshop.",
  robots: {
    index: false,
    follow: true,
  },
};

export default async function FavoritesPage() {
  const { products: allProducts, isLive } = await getAllActiveProducts();

  return <FavoritesView allProducts={allProducts} isLiveCatalog={isLive} />;
}
