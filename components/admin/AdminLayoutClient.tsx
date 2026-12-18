"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingBag,
  Image as ImageIcon,
  Settings,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Sparkles,
  Users,
  Bell,
  Tag,
  ShoppingCart,
  Star,
  Smartphone,
  Search,
  ArrowRight,
} from "lucide-react";
import { Logo } from "@/components/tienda/Logo";
import { logoutAdminAction } from "@/app/actions/auth";
import { AdminShellData } from "@/types";
import { formatCOP } from "@/lib/utils";

interface AdminLayoutClientProps {
  children: React.ReactNode;
  logoUrl?: string;
  storeName?: string;
  shellData?: AdminShellData;
}

const NAV_ITEMS = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard, badgeKey: null },
  { name: "Productos", href: "/admin/productos", icon: Package, badgeKey: null },
  { name: "Categorías", href: "/admin/categorias", icon: FolderTree, badgeKey: null },
  {
    name: "Inventario",
    href: "/admin/inventario",
    icon: Boxes,
    badgeKey: "lowStockCount" as const,
  },
  {
    name: "Pedidos",
    href: "/admin/pedidos",
    icon: ShoppingBag,
    badgeKey: "pendingOrders" as const,
  },
  { name: "Clientes", href: "/admin/clientes", icon: Users, badgeKey: null },
  {
    name: "Reseñas",
    href: "/admin/resenas",
    icon: Star,
    badgeKey: "unansweredReviews" as const,
  },
  {
    name: "Beta Testers",
    href: "/admin/beta-testers",
    icon: Smartphone,
    badgeKey: "pendingBetaTesters" as const,
  },
  { name: "Cupones y Flash", href: "/admin/cupones", icon: Tag, badgeKey: null },
  {
    name: "Carritos Aband.",
    href: "/admin/carritos",
    icon: ShoppingCart,
    badgeKey: "pendingCarts" as const,
  },
  { name: "Notificaciones", href: "/admin/notificaciones", icon: Bell, badgeKey: null },
  { name: "Banners", href: "/admin/banners", icon: ImageIcon, badgeKey: null },
  { name: "Ajustes", href: "/admin/ajustes", icon: Settings, badgeKey: null },
];

export function AdminLayoutClient({
  children,
  logoUrl,
  storeName,
  shellData,
}: AdminLayoutClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const navMatches = NAV_ITEMS.filter(
      (n) => !q || n.name.toLowerCase().includes(q)
    ).slice(0, q ? 5 : 6);

    if (!q || !shellData) {
      return {
        nav: navMatches,
        orders: [] as AdminShellData["quickOrders"],
        products: [] as AdminShellData["quickProducts"],
        customers: [] as AdminShellData["quickCustomers"],
      };
    }

    return {
      nav: navMatches,
      orders: shellData.quickOrders
        .filter(
          (o) =>
            o.code.toLowerCase().includes(q) ||
            o.customer_name.toLowerCase().includes(q) ||
            o.customer_phone.includes(q)
        )
        .slice(0, 5),
      products: shellData.quickProducts
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.sku && p.sku.toLowerCase().includes(q))
        )
        .slice(0, 5),
      customers: shellData.quickCustomers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.id_number.toLowerCase().includes(q) ||
            c.phone.includes(q) ||
            c.email.toLowerCase().includes(q)
        )
        .slice(0, 5),
    };
  }, [paletteQuery, shellData]);

  // If on /admin/login, don't show admin sidebar/header layout
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const navigateFromPalette = (href: string) => {
    setPaletteOpen(false);
    setPaletteQuery("");
    setIsMobileOpen(false);
    router.push(href);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col lg:flex-row">
      {/* Mobile Header Bar */}
      <header className="lg:hidden bg-white border-b border-[#F0E8F2] px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <Logo size="sm" showSlogan={false} logoUrl={logoUrl} storeName={storeName} />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Búsqueda rápida"
            className="p-2 text-[#6D4BB8] hover:bg-[#FCE4EF]/60 rounded-xl"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            className="p-2 text-[#6D4BB8] hover:bg-[#FCE4EF]/60 rounded-xl"
          >
            {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#F0E8F2] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 ${
          isMobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Top brand + Quick Search button */}
        <div className="p-5 border-b border-[#F0E8F2] space-y-3">
          <Logo size="sm" showSlogan={false} logoUrl={logoUrl} storeName={storeName} />
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EEEAFB] text-[10px] font-bold text-[#6D4BB8]">
            <Sparkles className="w-3 h-3 text-[#F472A8]" />
            <span>Panel de Control</span>
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF5FB] hover:bg-[#EEEAFB] border border-[#F0E8F2] text-xs text-[#7A7590] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#6D4BB8]" />
              <span>Buscar rápido...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#E6DCEB] text-[10px] font-bold text-[#6D4BB8]">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Navigation Links with Badges */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const badgeCount =
              item.badgeKey && shellData
                ? shellData.badges[item.badgeKey]
                : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileOpen(false)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-all ${
                  isActive
                    ? "bg-[#6D4BB8] text-white shadow-xs"
                    : "text-[#2E2A3B] hover:bg-[#FCE4EF]/50 hover:text-[#6D4BB8]"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-white" : "text-[#7A7590]"
                    }`}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      isActive
                        ? "bg-white/20 text-white"
                        : item.badgeKey === "pendingOrders" ||
                            item.badgeKey === "lowStockCount"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-[#EEEAFB] text-[#6D4BB8]"
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-4 border-t border-[#F0E8F2] space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 rounded-xl text-xs text-[#7A7590] hover:text-[#6D4BB8] hover:bg-[#FAF5FB] transition-colors"
          >
            <span>Ver tienda online</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <form action={logoutAdminAction}>
            <button
              type="submit"
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Backdrop for mobile drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Main Admin Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {children}
      </main>

      {/* Global Command Palette (Ctrl + K) */}
      {paletteOpen && (
        <div
          onClick={() => setPaletteOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-4 pt-16 sm:pt-24"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-[#E6DCEB] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#F0E8F2]">
              <Search className="w-4 h-4 text-[#6D4BB8]" />
              <input
                type="text"
                autoFocus
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Buscar pedido (ALY-...), producto, SKU, cliente o sección..."
                className="flex-1 text-sm text-[#2E2A3B] placeholder-[#7A7590] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="text-xs font-bold text-[#7A7590] hover:text-[#2E2A3B] px-2 py-1 rounded-lg bg-[#FAF5FB]"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4 text-xs">
              {searchResults.orders.length > 0 && (
                <div className="space-y-1">
                  <span className="px-2 text-[10px] font-extrabold uppercase text-[#7A7590]">
                    Pedidos
                  </span>
                  {searchResults.orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => navigateFromPalette("/admin/pedidos")}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FAF5FB] text-left cursor-pointer"
                    >
                      <span>
                        <strong className="text-[#6D4BB8] mr-2">
                          {o.code}
                        </strong>
                        <span className="font-semibold text-[#2E2A3B]">
                          {o.customer_name}
                        </span>
                      </span>
                      <span className="font-bold text-[#7A7590]">
                        {formatCOP(o.total)} • {o.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.products.length > 0 && (
                <div className="space-y-1">
                  <span className="px-2 text-[10px] font-extrabold uppercase text-[#7A7590]">
                    Productos e Inventario
                  </span>
                  {searchResults.products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => navigateFromPalette("/admin/inventario")}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FAF5FB] text-left cursor-pointer"
                    >
                      <span className="font-semibold text-[#2E2A3B] truncate">
                        {p.name}
                      </span>
                      <span className="font-bold text-[#6D4BB8] shrink-0">
                        {p.stock} un. • {formatCOP(p.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.customers.length > 0 && (
                <div className="space-y-1">
                  <span className="px-2 text-[10px] font-extrabold uppercase text-[#7A7590]">
                    Clientes
                  </span>
                  {searchResults.customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigateFromPalette("/admin/clientes")}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#FAF5FB] text-left cursor-pointer"
                    >
                      <span>
                        <strong className="text-[#2E2A3B] mr-2">
                          {c.name}
                        </strong>
                        <span className="text-[#7A7590]">{c.phone}</span>
                      </span>
                      <span className="text-[#6D4BB8] font-bold">
                        C.C. {c.id_number}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <span className="px-2 text-[10px] font-extrabold uppercase text-[#7A7590]">
                  Navegación del Panel
                </span>
                {searchResults.nav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigateFromPalette(item.href)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EEEAFB]/60 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 font-bold text-[#2E2A3B]">
                        <Icon className="w-4 h-4 text-[#6D4BB8]" />
                        <span>{item.name}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#7A7590]" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
