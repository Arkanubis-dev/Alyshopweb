import type { Metadata } from "next";
import {
  getCategories,
  getFeaturedProducts,
  getBanners,
  getProductsByCategory,
} from "@/lib/supabase/queries";
import { getFlashDealsConfigAction } from "@/app/actions/coupons";
import { MOCK_TRUST_ITEMS } from "@/lib/mock-data";
import type { BannerSlide } from "@/types";
import { CategorySidebar } from "@/components/tienda/CategorySidebar";
import { HeroCarousel } from "@/components/tienda/HeroCarousel";
import { CategoryPills } from "@/components/tienda/CategoryPills";
import { ProductGrid } from "@/components/tienda/ProductGrid";
import { TrustCards } from "@/components/tienda/TrustCards";
import { MiniCartCard } from "@/components/tienda/MiniCartCard";
import { PromoBannerCard } from "@/components/tienda/PromoBannerCard";
import { FlashDealsSection } from "@/components/tienda/FlashDealsSection";
import { PersonalizedRecommendations } from "@/components/tienda/PersonalizedRecommendations";
import { ChristmasWelcomeStrip } from "@/components/tienda/ChristmasWelcomeStrip";

export const revalidate = 60; // ISR cache revalidation every 60 seconds

export const metadata: Metadata = {
  title: {
    absolute: "alyshop | Papelería Kawaii, Cosméticos, Perfumes y Regalos en Colombia",
  },
  description:
    "Compra online papelería kawaii, cosméticos, perfumes, regalos personalizados y artículos únicos en Colombia. Envíos desde Bogotá a todo el país y pedidos fáciles por WhatsApp.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    url: "/",
    siteName: "alyshop",
    title: "alyshop | Papelería Kawaii, Cosméticos, Perfumes y Regalos en Colombia",
    description:
      "Compra online papelería kawaii, cosméticos, perfumes y regalos personalizados en Colombia. Envíos a todo el país por WhatsApp.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "alyshop Colombia - Tienda Online",
      },
    ],
  },
};

export default async function HomePage() {
  // Fetch real data from Supabase (or automatic mock fallback if no credentials yet)
  const [
    categories,
    featuredProducts,
    bannerSlides,
    { products: allProducts },
    flashConfig,
  ] = await Promise.all([
    getCategories(),
    getFeaturedProducts(),
    getBanners(),
    getProductsByCategory("todos"),
    getFlashDealsConfigAction(),
  ]);

  const flashProducts =
    flashConfig.product_ids.length > 0
      ? allProducts.filter((p) => flashConfig.product_ids.includes(p.id))
      : allProducts.filter(
          (p) => p.compare_price && p.compare_price > p.price && p.stock > 0
        );

  const betaAppBanner: BannerSlide = {
    id: "alyshop-app-beta-promo",
    badge_text: "App Android Beta • Gana Recompensas",
    title: "¡Prueba nuestra App Beta y gana cupones!",
    subtitle:
      "Sé de los primeros en descargar la app oficial de alyshop. Inscribe tu correo para enviarte el enlace privado de Beta Tester y recibe cupones y recompensas exclusivas dentro de la app.",
    cta_text: "Inscribir mi correo gratis",
    link: "/app-beta",
    image_url: "/app-beta-banner.jpg",
    bg_gradient: "from-[#EEEAFB] via-[#FCE4EF] to-[#FFFBF7]",
    sort_order: 0,
    duration_ms: 10000,
    is_active: true,
  };

  const orderedBanners = [betaAppBanner, ...bannerSlides];

  const trustItems = MOCK_TRUST_ITEMS;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6">
      {/* 3-Column Layout (Desktop >= 1280px) */}
      <div className="flex flex-col lg:flex-row gap-5 xl:gap-6 items-start">
        {/* ======================================================== */}
        {/* COLUMNA IZQUIERDA (~240px, Desktop >= 1280px) */}
        {/* ======================================================== */}
        <aside className="hidden xl:block w-[240px] shrink-0 sticky top-22 self-start">
          <CategorySidebar categories={categories} />
        </aside>

        {/* ======================================================== */}
        {/* COLUMNA CENTRAL (La más ancha) */}
        {/* ======================================================== */}
        <main className="flex-1 min-w-0 w-full space-y-6 sm:space-y-8">
          <h1 className="sr-only">
            alyshop Colombia: Papelería kawaii, cosméticos, perfumes y regalos personalizados en Bogotá con envíos a todo el país
          </h1>

          {/* a) Banner Hero Carousel */}
          <HeroCarousel slides={orderedBanners} />

          {/* a.1) Toque Navideño Alyshop con Muñequitos 3D */}
          <ChristmasWelcomeStrip />

          {/* b) Fila de Categorías Circulares */}
          <CategoryPills categories={categories} />

          {/* c) Ofertas Relámpago con cuenta regresiva */}
          <FlashDealsSection config={flashConfig} products={flashProducts} />

          {/* d) Sección "Productos destacados" (4 columnas en desktop) */}
          <ProductGrid
            title="Productos destacados"
            products={featuredProducts}
            viewAllLink="/categoria/todos"
          />

          {/* e) Vistos recientemente y recomendaciones por historial */}
          <PersonalizedRecommendations catalogProducts={allProducts} />

          {/* Mobile & Tablet Fallback for Right Column Elements */}
          <div className="lg:hidden space-y-6 pt-4 border-t border-[#F0E8F2]">
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8]">
                Compra con total tranquilidad
              </h3>
              <TrustCards items={trustItems} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <MiniCartCard />
              <PromoBannerCard />
            </div>
          </div>
        </main>

        {/* ======================================================== */}
        {/* COLUMNA DERECHA (~260px, Desktop >= 1024px/1280px) */}
        {/* ======================================================== */}
        <aside className="hidden lg:flex flex-col w-[260px] shrink-0 space-y-5 sticky top-22 self-start">
          {/* a) Tres tarjetas de confianza */}
          <TrustCards items={trustItems} />

          {/* b) Tarjeta "Tu carrito" (mini carrito) */}
          <MiniCartCard />

          {/* c) Banner decorativo vertical */}
          <PromoBannerCard />
        </aside>
      </div>
    </div>
  );
}
