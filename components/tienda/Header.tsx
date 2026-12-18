"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { User, ChevronDown, Menu, LogOut, Shield, Wallet } from "lucide-react";
import { NAV_ICONS } from "@/lib/category-icons";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";
import { MobileCategoryDrawer } from "./MobileCategoryDrawer";
import { WalletQuickModal } from "./WalletQuickModal";
import { getMyWalletAction } from "@/app/actions/wallet";
import { useCartStore } from "@/store/useCartStore";
import { useFavoritesStore } from "@/store/useFavoritesStore";
import { formatCOP } from "@/lib/utils";
import { isColorDark } from "@/lib/theme-palettes";
import { createClient } from "@/lib/supabase/client";
import { signInWithGoogleForStore, signOutCustomer } from "@/lib/customer-auth";
import { Category } from "@/types";

interface HeaderProps {
  logoUrl?: string;
  storeName?: string;
  headerBg?: string;
  categories?: Category[];
}

const emptySubscribe = () => () => {};

export function Header({ logoUrl, storeName, headerBg, categories = [] }: HeaderProps = {}) {
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [customerUser, setCustomerUser] = useState<{ email: string; name?: string } | null>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const isAndroidApp = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== "undefined" && navigator.userAgent.includes("AlyshopAndroid"),
    () => false
  );

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) {
        const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
        const fullName = typeof meta.full_name === "string" ? meta.full_name : undefined;
        setCustomerUser({ email: data.user.email, name: fullName });
        getMyWalletAction().then((w) => {
          if (w.authenticated) setWalletBalance(w.wallet.balance);
        });
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.email) {
        const meta = (session.user.user_metadata || {}) as Record<string, unknown>;
        const fullName = typeof meta.full_name === "string" ? meta.full_name : undefined;
        setCustomerUser({ email: session.user.email, name: fullName });
        getMyWalletAction().then((w) => {
          if (w.authenticated) setWalletBalance(w.wallet.balance);
        });
      } else {
        setCustomerUser(null);
        setWalletBalance(0);
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const isDark = isColorDark(headerBg);

  // Zustand stores
  const cartItemsCount = useCartStore((state) => state.getTotalItems());
  const hasCartHydrated = useCartStore((state) => state.hasHydrated);
  const favoritesCount = useFavoritesStore((state) => state.getCount());
  const hasFavHydrated = useFavoritesStore((state) => state.hasHydrated);

  return (
    <>
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b shadow-xs transition-all ${
          isDark ? "border-white/10" : "border-[#F0E8F2]"
        }`}
        style={{
          backgroundColor: headerBg
            ? isDark
              ? headerBg
              : `${headerBg}F5`
            : "rgba(255, 251, 247, 0.95)",
        }}
      >
        {/* Main Header Container */}
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-4 py-2.5 sm:py-3.5">
            {/* Mobile Menu Trigger & Logo */}
            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
              {!isAndroidApp && (
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  className={`lg:hidden p-1.5 sm:p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                    isDark
                      ? "text-white hover:bg-white/10"
                      : "text-[#6D4BB8] hover:bg-[#FCE4EF]/60"
                  }`}
                  aria-label="Abrir menú de categorías"
                >
                  <Menu className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.8} />
                </button>
              )}

              <Logo logoUrl={logoUrl} storeName={storeName} />
            </div>

            {/* Desktop Search Bar */}
            <div className="hidden md:flex flex-1 max-w-xl lg:max-w-2xl mx-4">
              <SearchBar />
            </div>

            {/* Right Action Icons (Icon on top, text below) */}
            <div className="flex items-center gap-1 sm:gap-4 md:gap-5 shrink-0">
              {/* Mi Cuenta */}
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsAccountOpen((prev) => !prev)}
                  className={`flex flex-col items-center justify-center group py-1 px-1.5 sm:px-2 rounded-xl transition-colors cursor-pointer ${
                    isDark ? "hover:bg-white/10" : "hover:bg-[#FCE4EF]/40"
                  }`}
                  aria-expanded={isAccountOpen}
                  aria-label="Mi cuenta"
                >
                  <div className="flex items-center transition-transform group-hover:scale-105">
                    <Image
                      src={NAV_ICONS.account}
                      alt="Mi cuenta"
                      width={28}
                      height={28}
                      className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
                    />
                    <ChevronDown className="w-3 h-3 -mr-1 ml-0.5 text-[#6D4BB8] opacity-70 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <span
                    className={`text-[10px] sm:text-xs font-medium transition-colors mt-0.5 whitespace-nowrap ${
                      isDark
                        ? "text-white/90 group-hover:text-white"
                        : "text-[#2E2A3B] group-hover:text-[#6D4BB8]"
                    }`}
                  >
                    Mi cuenta
                  </span>
                </button>

                {/* Account dropdown */}
                {isAccountOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-2xl border border-[#F0E8F2] shadow-lg py-2 z-50 animate-in fade-in duration-150">
                    {customerUser ? (
                      <>
                        <div className="px-4 py-2 border-b border-[#FAF5FC]">
                          <p className="text-xs font-bold text-[#2E2A3B] truncate">
                            {customerUser.name || "Mi cuenta"}
                          </p>
                          <p className="text-[11px] text-[#7A7590] truncate">
                            {customerUser.email}
                          </p>
                        </div>
                        <Link
                          href="/mi-cuenta"
                          onClick={() => setIsAccountOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-xs text-[#2E2A3B] hover:bg-[#FCE4EF]/40 hover:text-[#6D4BB8] transition-colors"
                        >
                          <User className="w-3.5 h-3.5 text-[#6D4BB8]" />
                          Mi perfil y pedidos
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountOpen(false);
                            setIsWalletOpen(true);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#6D4BB8] font-bold hover:bg-[#FCE4EF]/40 transition-colors text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Wallet className="w-3.5 h-3.5 text-[#F472A8]" />
                            Billetera / Redimir
                          </span>
                          {walletBalance > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#EEEAFB] text-[10px] font-extrabold">
                              {formatCOP(walletBalance)}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setIsAccountOpen(false);
                            await signOutCustomer();
                            router.refresh();
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Cerrar sesión
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="px-4 py-2 border-b border-[#FAF5FC]">
                          <p className="text-xs font-semibold text-[#2E2A3B]">Bienvenido a alyshop</p>
                          <p className="text-[11px] text-[#7A7590]">Tu perfil de compras</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountOpen(false);
                            signInWithGoogleForStore("/mi-cuenta");
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#6D4BB8] hover:bg-[#FCE4EF]/40 transition-colors text-left cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5 text-[#F472A8]" />
                          Iniciar sesión con Google
                        </button>
                        <Link
                          href="/mi-cuenta"
                          onClick={() => setIsAccountOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 text-xs text-[#2E2A3B] hover:bg-[#FCE4EF]/40 hover:text-[#6D4BB8] transition-colors"
                        >
                          <User className="w-3.5 h-3.5 text-[#6D4BB8]" />
                          Ver mi cuenta
                        </Link>
                      </>
                    )}
                    <div className="mt-1 pt-1 border-t border-[#FAF5FC]">
                      <Link
                        href="/admin/login"
                        onClick={() => setIsAccountOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-[11px] text-[#7A7590] hover:bg-[#FAF5FB] hover:text-[#6D4BB8] transition-colors"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Acceso Administrador
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Billetera / Redimir */}
              <button
                type="button"
                onClick={() => setIsWalletOpen(true)}
                className={`relative flex flex-col items-center justify-center group py-1 px-1.5 sm:px-2 rounded-xl transition-colors cursor-pointer ${
                  isDark ? "hover:bg-white/10" : "hover:bg-[#FCE4EF]/40"
                }`}
                aria-label="Abrir Billetera Virtual y Redimir Cupón"
              >
                <div className="relative transition-transform group-hover:scale-105">
                  <div
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-xl flex items-center justify-center ${
                      isDark
                        ? "bg-white/15 text-[#F472A8]"
                        : "bg-[#EEEAFB] text-[#6D4BB8]"
                    }`}
                  >
                    <Wallet className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                  </div>
                  {customerUser && walletBalance > 0 && (
                    <span className="absolute -top-1.5 -right-3 px-1.5 h-4 rounded-full bg-[#10B981] text-white text-[9px] font-extrabold flex items-center justify-center shadow-xs whitespace-nowrap">
                      {walletBalance >= 1000
                        ? `$${Math.round(walletBalance / 1000)}k`
                        : `$${walletBalance}`}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-medium transition-colors mt-0.5 whitespace-nowrap ${
                    isDark
                      ? "text-white/90 group-hover:text-white"
                      : "text-[#2E2A3B] group-hover:text-[#6D4BB8]"
                  }`}
                >
                  {customerUser ? "Billetera" : "Redimir"}
                </span>
              </button>

              {/* Favoritos */}
              <Link
                href="/favoritos"
                className={`relative flex flex-col items-center justify-center group py-1 px-1.5 sm:px-2 rounded-xl transition-colors ${
                  isDark ? "hover:bg-white/10" : "hover:bg-[#FCE4EF]/40"
                }`}
                aria-label="Ver productos favoritos"
              >
                <div className="relative transition-transform group-hover:scale-105">
                  <Image
                    src={NAV_ICONS.favorites}
                    alt="Favoritos"
                    width={28}
                    height={28}
                    className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
                  />
                  {hasFavHydrated && favoritesCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#F472A8] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                      {favoritesCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-medium transition-colors mt-0.5 whitespace-nowrap ${
                    isDark
                      ? "text-white/90 group-hover:text-white"
                      : "text-[#2E2A3B] group-hover:text-[#6D4BB8]"
                  }`}
                >
                  Favoritos
                </span>
              </Link>

              {/* Carrito */}
              <Link
                href="/carrito"
                className={`relative flex flex-col items-center justify-center group py-1 px-1.5 sm:px-2 rounded-xl transition-colors ${
                  isDark ? "hover:bg-white/10" : "hover:bg-[#FCE4EF]/40"
                }`}
                aria-label="Ver carrito de compras"
              >
                <div className="relative transition-transform group-hover:scale-105">
                  <Image
                    src={NAV_ICONS.cart}
                    alt="Carrito"
                    width={28}
                    height={28}
                    className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
                  />
                  {hasCartHydrated && cartItemsCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4.5 h-4.5 px-1 rounded-full bg-[#F472A8] text-white text-[10px] font-bold flex items-center justify-center shadow-xs animate-in zoom-in-75">
                      {cartItemsCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-medium transition-colors mt-0.5 whitespace-nowrap ${
                    isDark
                      ? "text-white/90 group-hover:text-white"
                      : "text-[#2E2A3B] group-hover:text-[#6D4BB8]"
                  }`}
                >
                  Carrito
                </span>
              </Link>
            </div>
          </div>

          {/* Mobile Search Bar Row */}
          <div className="pb-3 md:hidden">
            <SearchBar />
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <MobileCategoryDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        logoUrl={logoUrl}
        storeName={storeName}
        categories={categories}
      />

      {/* Modal Billetera Virtual y Redención Rápida */}
      <WalletQuickModal
        isOpen={isWalletOpen}
        onClose={() => setIsWalletOpen(false)}
        onBalanceUpdated={setWalletBalance}
      />
    </>
  );
}
