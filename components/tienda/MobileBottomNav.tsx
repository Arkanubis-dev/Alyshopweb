"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { NAV_ICONS } from "@/lib/category-icons";
import { useCartStore } from "@/store/useCartStore";
import { useFavoritesStore } from "@/store/useFavoritesStore";
import { MobileCategoryDrawer } from "./MobileCategoryDrawer";
import { Category } from "@/types";

interface MobileBottomNavProps {
  categories?: Category[];
}

const emptySubscribe = () => () => {};

export function MobileBottomNav({ categories = [] }: MobileBottomNavProps = {}) {
  const pathname = usePathname();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const isAndroidApp = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== "undefined" && navigator.userAgent.includes("AlyshopAndroid"),
    () => false
  );

  const cartCount = useCartStore((state) => state.getTotalItems());
  const hasCartHydrated = useCartStore((state) => state.hasHydrated);
  const favCount = useFavoritesStore((state) => state.getCount());
  const hasFavHydrated = useFavoritesStore((state) => state.hasHydrated);

  return (
    <>
      <nav
        aria-label="Navegación móvil inferior"
        className={`fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#F0E8F2] pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] px-2 sm:px-4 shadow-[0_-4px_20px_rgba(109,75,184,0.08)] ${
          isAndroidApp ? "" : "lg:hidden"
        }`}
      >
        <div className="flex items-center justify-around">
          {/* Inicio */}
          <Link
            href="/"
            className={`flex flex-col items-center justify-center py-1 px-1.5 sm:px-3 transition-colors ${
              pathname === "/" ? "text-[#6D4BB8]" : "text-[#7A7590] hover:text-[#2E2A3B]"
            }`}
          >
            <Image
              src={NAV_ICONS.home}
              alt="Inicio"
              width={28}
              height={28}
              className={`w-6 h-6 object-contain transition-transform ${
                pathname === "/" ? "scale-110" : "opacity-90"
              }`}
            />
            <span
              className={`text-[10px] mt-0.5 ${
                pathname === "/" ? "font-bold text-[#6D4BB8]" : "font-medium"
              }`}
            >
              Inicio
            </span>
          </Link>

          {/* Categorías (Drawer trigger) */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-1.5 sm:px-3 text-[#7A7590] hover:text-[#2E2A3B] transition-colors"
          >
            <Image
              src={NAV_ICONS.categories}
              alt="Categorías"
              width={28}
              height={28}
              className={`w-6 h-6 object-contain transition-transform ${
                isDrawerOpen ? "scale-110" : "opacity-90"
              }`}
            />
            <span className="text-[10px] font-medium mt-0.5">Categorías</span>
          </button>

          {/* Favoritos */}
          <Link
            href="/favoritos"
            className={`relative flex flex-col items-center justify-center py-1 px-1.5 sm:px-3 transition-colors ${
              pathname === "/favoritos" ? "text-[#6D4BB8]" : "text-[#7A7590] hover:text-[#2E2A3B]"
            }`}
          >
            <div className="relative">
              <Image
                src={NAV_ICONS.favorites}
                alt="Favoritos"
                width={28}
                height={28}
                className={`w-6 h-6 object-contain transition-transform ${
                  pathname === "/favoritos" ? "scale-110" : "opacity-90"
                }`}
              />
              {hasFavHydrated && favCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-3.5 h-3.5 px-0.5 rounded-full bg-[#F472A8] text-white text-[9px] font-bold flex items-center justify-center">
                  {favCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] mt-0.5 ${
                pathname === "/favoritos" ? "font-bold text-[#6D4BB8]" : "font-medium"
              }`}
            >
              Favoritos
            </span>
          </Link>

          {/* Carrito */}
          <Link
            href="/carrito"
            className={`relative flex flex-col items-center justify-center py-1 px-1.5 sm:px-3 transition-colors ${
              pathname === "/carrito" ? "text-[#6D4BB8]" : "text-[#7A7590] hover:text-[#2E2A3B]"
            }`}
          >
            <div className="relative">
              <Image
                src={NAV_ICONS.cart}
                alt="Carrito"
                width={28}
                height={28}
                className={`w-6 h-6 object-contain transition-transform ${
                  pathname === "/carrito" ? "scale-110" : "opacity-90"
                }`}
              />
              {hasCartHydrated && cartCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-3.5 h-3.5 px-0.5 rounded-full bg-[#F472A8] text-white text-[9px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] mt-0.5 ${
                pathname === "/carrito" ? "font-bold text-[#6D4BB8]" : "font-medium"
              }`}
            >
              Carrito
            </span>
          </Link>

          {/* Cuenta */}
          <Link
            href="/mi-cuenta"
            className={`flex flex-col items-center justify-center py-1 px-1.5 sm:px-3 transition-colors ${
              pathname === "/mi-cuenta" ? "text-[#6D4BB8]" : "text-[#7A7590] hover:text-[#2E2A3B]"
            }`}
          >
            <Image
              src={NAV_ICONS.account}
              alt="Cuenta"
              width={28}
              height={28}
              className={`w-6 h-6 object-contain transition-transform ${
                pathname === "/mi-cuenta" ? "scale-110" : "opacity-90"
              }`}
            />
            <span
              className={`text-[10px] mt-0.5 ${
                pathname === "/mi-cuenta" ? "font-bold text-[#6D4BB8]" : "font-medium"
              }`}
            >
              Cuenta
            </span>
          </Link>
        </div>
      </nav>

      {/* Drawer */}
      <MobileCategoryDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        categories={categories}
      />
    </>
  );
}
