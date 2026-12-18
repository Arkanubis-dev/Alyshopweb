"use client";

import { useMemo } from "react";
import { Sparkles, History } from "lucide-react";
import { Product } from "@/types";
import { useHistoryStore } from "@/store/useHistoryStore";
import { useCartStore } from "@/store/useCartStore";
import { ProductCard } from "./ProductCard";
import { ResponsiveProductGrid } from "./ResponsiveProductGrid";

interface PersonalizedRecommendationsProps {
  catalogProducts: Product[];
  excludeProductId?: string;
  showRecentlyViewed?: boolean;
  maxItems?: number;
}

export function PersonalizedRecommendations({
  catalogProducts,
  excludeProductId,
  showRecentlyViewed = true,
  maxItems = 8,
}: PersonalizedRecommendationsProps) {
  const recentProducts = useHistoryStore((s) => s.recentProducts);
  const categoryHits = useHistoryStore((s) => s.categoryHits);
  const historyHydrated = useHistoryStore((s) => s.hasHydrated);
  const cartItems = useCartStore((s) => s.items);

  const cartIds = useMemo(
    () => new Set(cartItems.map((c) => c.product.id)),
    [cartItems]
  );

  const visibleRecent = useMemo(() => {
    if (!historyHydrated) return [];
    return recentProducts
      .filter((p) => p.id !== excludeProductId)
      .slice(0, 4);
  }, [historyHydrated, recentProducts, excludeProductId]);

  const recommended = useMemo(() => {
    if (!historyHydrated) return [];

    // Solo mostrar recomendaciones personalizadas cuando ya hay historial o carrito
    const hasSignals =
      recentProducts.length > 0 ||
      Object.keys(categoryHits).length > 0 ||
      cartItems.length > 0;

    if (!hasSignals) return [];

    const recentSet = new Set(recentProducts.map((p) => p.id));

    return [...catalogProducts]
      .filter(
        (p) =>
          p.is_active !== false &&
          p.stock > 0 &&
          p.id !== excludeProductId &&
          !cartIds.has(p.id)
      )
      .map((p) => {
        const catScore = (categoryHits[p.category_id] || 0) * 10;
        const promoScore =
          p.compare_price && p.compare_price > p.price ? 3 : 0;
        const featuredScore = p.is_featured ? 2 : 0;
        const noveltyBonus = recentSet.has(p.id) ? 0 : 4;
        return {
          product: p,
          score: catScore + promoScore + featuredScore + noveltyBonus,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, maxItems)
      .map((x) => x.product);
  }, [
    historyHydrated,
    recentProducts,
    categoryHits,
    cartItems.length,
    catalogProducts,
    excludeProductId,
    cartIds,
    maxItems,
  ]);

  if (!historyHydrated) return null;

  return (
    <div className="space-y-8">
      {showRecentlyViewed && visibleRecent.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-[#F0E8F2]">
            <History className="w-4 h-4 text-[#6D4BB8]" />
            <h2 className="text-lg sm:text-xl font-bold text-[#2E2A3B] tracking-tight">
              Vistos recientemente
            </h2>
          </div>

          <ResponsiveProductGrid webGridClassName="grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4.5">
            {visibleRecent.map((prod) => (
              <div key={prod.id} className="h-full">
                <ProductCard product={prod} />
              </div>
            ))}
          </ResponsiveProductGrid>
        </section>
      )}

      {recommended.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-[#F0E8F2]">
            <Sparkles className="w-4 h-4 text-[#F472A8]" />
            <h2 className="text-lg sm:text-xl font-bold text-[#2E2A3B] tracking-tight">
              Recomendado para ti según lo que miraste
            </h2>
          </div>

          <ResponsiveProductGrid webGridClassName="grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4.5">
            {recommended.map((prod) => (
              <div key={prod.id} className="h-full">
                <ProductCard product={prod} />
              </div>
            ))}
          </ResponsiveProductGrid>
        </section>
      )}
    </div>
  );
}
