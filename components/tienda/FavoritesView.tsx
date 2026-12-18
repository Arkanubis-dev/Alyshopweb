"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { Heart, ChevronRight, ShoppingBag, ArrowLeft, Trash2 } from "lucide-react";
import { useFavoritesStore } from "@/store/useFavoritesStore";
import { useCartStore } from "@/store/useCartStore";
import { Product } from "@/types";
import { ProductCard } from "./ProductCard";
import { ResponsiveProductGrid } from "./ResponsiveProductGrid";

interface FavoritesViewProps {
  allProducts: Product[];
  isLiveCatalog?: boolean;
}

export function FavoritesView({ allProducts, isLiveCatalog = false }: FavoritesViewProps) {
  const favorites = useFavoritesStore((state) => state.favorites);
  const hasFavHydrated = useFavoritesStore((state) => state.hasHydrated);
  const pruneFavorites = useFavoritesStore((state) => state.pruneFavorites);
  const clearFavorites = useFavoritesStore((state) => state.clearFavorites);
  const addItem = useCartStore((state) => state.addItem);

  // Sync out any stale/deleted product IDs once live catalog is ready
  useEffect(() => {
    if (hasFavHydrated && isLiveCatalog && allProducts.length > 0 && favorites.length > 0) {
      pruneFavorites(allProducts.map((p) => p.id));
    }
  }, [hasFavHydrated, isLiveCatalog, allProducts, favorites.length, pruneFavorites]);

  // Filter products that are in the user's favorites list
  const favoritedProducts = useMemo(() => {
    if (!hasFavHydrated) return [];
    const favoriteSet = new Set(favorites);
    return allProducts.filter((product) => favoriteSet.has(product.id));
  }, [allProducts, favorites, hasFavHydrated]);

  const handleAddAllToCart = () => {
    favoritedProducts.forEach((product) => {
      if (product.stock > 0) {
        addItem(product, 1);
      }
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6 space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#7A7590]">
        <Link href="/" className="hover:text-[#6D4BB8] transition-colors">
          Inicio
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#7A7590]/50" />
        <span className="font-semibold text-[#6D4BB8]">Mis Favoritos</span>
      </nav>

      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FCE4EF] text-[#F472A8] flex items-center justify-center shadow-xs">
            <Heart className="w-6 h-6 fill-[#F472A8]" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#2E2A3B] tracking-tight">
              Mis Productos Favoritos
            </h1>
            <p className="text-xs sm:text-sm text-[#7A7590]">
              {!hasFavHydrated
                ? "Cargando tus productos guardados..."
                : favoritedProducts.length === 1
                ? "1 artículo guardado para después"
                : `${favoritedProducts.length} artículos guardados para después`}
            </p>
          </div>
        </div>

        {hasFavHydrated && favoritedProducts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAddAllToCart}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F472A8] hover:bg-[#E35E96] text-white text-xs sm:text-sm font-bold shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Agregar todos al carrito</span>
            </button>
            <button
              type="button"
              onClick={clearFavorites}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FAF5FB] hover:bg-red-50 text-[#7A7590] hover:text-red-600 border border-[#F0E8F2] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Vaciar lista</span>
            </button>
          </div>
        )}
      </div>

      {/* Loading skeleton, Products Grid, or Empty State */}
      {!hasFavHydrated ? (
        <ResponsiveProductGrid webGridClassName="grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-3/4 rounded-2xl bg-white border border-[#F0E8F2] animate-pulse p-3 space-y-3"
            >
              <div className="aspect-square rounded-xl bg-[#FAF5FB]" />
              <div className="h-3.5 w-3/4 rounded bg-[#FAF5FB]" />
              <div className="h-4 w-1/2 rounded bg-[#FAF5FB]" />
            </div>
          ))}
        </ResponsiveProductGrid>
      ) : favoritedProducts.length > 0 ? (
        <ResponsiveProductGrid webGridClassName="grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5">
          {favoritedProducts.map((product) => (
            <div key={product.id} className="h-full">
              <ProductCard product={product} />
            </div>
          ))}
        </ResponsiveProductGrid>
      ) : (
        <div className="bg-white rounded-3xl border border-[#F0E8F2] p-12 text-center space-y-4 max-w-md mx-auto shadow-xs">
          <div className="w-16 h-16 rounded-full bg-[#FCE4EF] text-[#F472A8] flex items-center justify-center mx-auto">
            <Heart className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[#2E2A3B]">
              Aún no tienes favoritos guardados
            </h3>
            <p className="text-xs sm:text-sm text-[#7A7590]">
              Haz clic en el corazón de cualquier producto para guardarlo aquí y comprarlo cuando quieras.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#F472A8] hover:bg-[#E35E96] text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Explorar la tienda</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
