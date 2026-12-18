"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag, Star, Check } from "lucide-react";
import { Product } from "@/types";
import { formatCOP } from "@/lib/utils";
import { useCartStore } from "@/store/useCartStore";
import { useFavoritesStore } from "@/store/useFavoritesStore";
import { useIsAndroidApp } from "@/hooks/useIsAndroidApp";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const isAndroidApp = useIsAndroidApp();
  const addItem = useCartStore((state) => state.addItem);
  const isFavorite = useFavoritesStore(
    (state) => state.hasHydrated && state.favorites.includes(product.id)
  );
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);

  const isOutOfStock = product.stock <= 0;
  const isLowStock = !isOutOfStock && product.stock <= product.low_stock_threshold;
  const discountPct =
    product.compare_price && product.compare_price > product.price
      ? Math.round(((product.compare_price - product.price) / product.compare_price) * 100)
      : 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    const success = addItem(product, 1);
    if (success) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    }
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(product.id);
  };

  return (
    <div
      className={`group h-full flex flex-col justify-between bg-white border border-[#F0E8F2] hover:shadow-md hover:border-[#E4D5E8] transition-all duration-200 overflow-hidden relative ${
        isAndroidApp ? "rounded-2xl shadow-sm" : "rounded-[14px] shadow-xs"
      }`}
    >
      {/* Top Image Container (Square 1:1) */}
      <div className="relative aspect-square w-full bg-[#FAF5FB] overflow-hidden">
        {/* Product Image */}
        <Link href={`/producto/${product.slug}`} className="block w-full h-full">
          <div className="relative w-full h-full">
            <Image
              src={product.images[0]?.url || "/placeholder.png"}
              alt={
                product.category_name
                  ? `${product.name} - ${product.category_name} en alyshop Colombia`
                  : `${product.name} - alyshop Colombia`
              }
              fill
              unoptimized={Boolean(product.images[0]?.url?.startsWith("data:"))}
              sizes={
                isAndroidApp
                  ? "(max-width: 640px) 100vw, 50vw"
                  : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              }
              className={`object-cover group-hover:scale-105 transition-transform duration-300 ${
                isAndroidApp ? "rounded-t-[15px]" : "rounded-t-[13px]"
              } ${isOutOfStock ? "grayscale opacity-70" : ""}`}
            />
          </div>
        </Link>

        {/* Favorite Heart Button (Top Right) */}
        <button
          type="button"
          onClick={handleToggleFavorite}
          aria-label={isFavorite ? "Quitar de favoritos" : "Guardar en favoritos"}
          className={`absolute top-2.5 right-2.5 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-[#7A7590] hover:text-[#F472A8] shadow-xs transition-transform active:scale-90 hover:scale-110 z-10 ${
            isAndroidApp ? "w-10 h-10" : "w-8 h-8"
          }`}
        >
          <Heart
            className={`transition-colors ${
              isAndroidApp ? "w-5 h-5" : "w-4 h-4"
            } ${
              isFavorite
                ? "text-[#F472A8] fill-[#F472A8]"
                : "text-[#7A7590] hover:text-[#F472A8]"
            }`}
            strokeWidth={1.75}
          />
        </button>

        {/* Stock Badges (Top Left) */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1">
          {isOutOfStock && (
            <span
              className={`font-bold rounded-md bg-[#2E2A3B]/80 text-white uppercase tracking-wider backdrop-blur-xs ${
                isAndroidApp ? "px-2.5 py-1 text-[11px]" : "px-2 py-0.5 text-[10px]"
              }`}
            >
              Agotado
            </span>
          )}
          {isLowStock && (
            <span
              className={`font-bold rounded-md bg-[#FFF1CC] text-[#9A6B0A] border border-[#FDE397] uppercase tracking-wider shadow-xs ${
                isAndroidApp ? "px-2.5 py-1 text-[11px]" : "px-2 py-0.5 text-[10px]"
              }`}
            >
              Pocas unidades
            </span>
          )}
          {discountPct > 0 && !isOutOfStock && (
            <span
              className={`font-bold rounded-md bg-[#FCE4EF] text-[#D94883] border border-[#F8C8E1] uppercase tracking-wider ${
                isAndroidApp ? "px-2.5 py-1 text-[11px]" : "px-2 py-0.5 text-[10px]"
              }`}
            >
              {isAndroidApp ? `-${discountPct}% Oferta` : "Oferta"}
            </span>
          )}
        </div>
      </div>

      {/* Product Content Details */}
      <div
        className={`flex flex-col flex-1 justify-between ${
          isAndroidApp ? "p-4 gap-3" : "p-3.5 gap-2"
        }`}
      >
        <div>
          {/* Product Name */}
          <Link href={`/producto/${product.slug}`}>
            <h3
              className={`text-[#2E2A3B] line-clamp-2 leading-snug group-hover:text-[#6D4BB8] transition-colors ${
                isAndroidApp ? "text-base font-bold" : "text-sm font-semibold"
              }`}
            >
              {product.name}
            </h3>
          </Link>

          {/* Variant or short detail in small gray */}
          {product.detail && (
            <p
              className={`text-[#7A7590] ${
                isAndroidApp
                  ? "text-xs mt-1 line-clamp-2"
                  : "text-[11px] mt-0.5 truncate"
              }`}
            >
              {product.detail}
            </p>
          )}
        </div>

        {/* Price, Rating and Add to Cart Action */}
        <div
          className={`border-t border-[#FAF5FC] flex items-end justify-between gap-2 ${
            isAndroidApp ? "pt-2.5" : "pt-1"
          }`}
        >
          <div className="flex flex-col min-w-0">
            {/* Price with comparison */}
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
              <span
                className={`text-[#2E2A3B] tracking-tight ${
                  isAndroidApp
                    ? "text-xl font-black"
                    : "text-sm sm:text-[17px] font-bold"
                }`}
              >
                {formatCOP(product.price)}
              </span>
              {product.compare_price && product.compare_price > product.price && (
                <span
                  className={`text-[#7A7590]/70 line-through ${
                    isAndroidApp ? "text-xs" : "text-[11px] sm:text-xs"
                  }`}
                >
                  {formatCOP(product.compare_price)}
                </span>
              )}
            </div>

            {/* Rating stars & review count */}
            <div className={`flex items-center gap-1 ${isAndroidApp ? "mt-1" : "mt-0.5"}`}>
              <div className="flex items-center text-[#F5A623]">
                <Star
                  className={`fill-[#F5A623] text-[#F5A623] ${
                    isAndroidApp ? "w-3.5 h-3.5" : "w-3 h-3"
                  }`}
                />
              </div>
              <span
                className={`font-medium text-[#2E2A3B] ${
                  isAndroidApp ? "text-xs" : "text-[11px]"
                }`}
              >
                {product.rating_avg.toFixed(1)}
              </span>
              <span className={`text-[#7A7590] ${isAndroidApp ? "text-xs" : "text-[10px]"}`}>
                ({product.rating_count})
              </span>
            </div>
          </div>

          {/* Rounded button with cart icon in bottom-right corner */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            aria-label={
              isOutOfStock
                ? "Producto agotado"
                : `Agregar ${product.name} al carrito`
            }
            className={`rounded-xl flex items-center justify-center transition-all duration-200 shadow-xs shrink-0 ${
              isAndroidApp
                ? "h-10 px-4 gap-1.5 text-xs font-bold"
                : "w-9 h-9 sm:w-10 sm:h-10"
            } ${
              isOutOfStock
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : justAdded
                ? "bg-[#6D4BB8] text-white scale-95"
                : isAndroidApp
                ? "bg-[#F472A8] hover:bg-[#E35E96] text-white active:scale-95"
                : "bg-[#FCE4EF] hover:bg-[#F472A8] text-[#F472A8] hover:text-white active:scale-90"
            }`}
            title={isOutOfStock ? "Agotado" : "Agregar al carrito"}
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4 animate-in zoom-in" strokeWidth={2.5} />
                {isAndroidApp && <span>Agregado</span>}
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" strokeWidth={1.8} />
                {isAndroidApp && <span>{isOutOfStock ? "Agotado" : "Agregar"}</span>}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
