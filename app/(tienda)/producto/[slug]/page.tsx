import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getProductBySlug,
  getRelatedProducts,
  getStoreSettings,
} from "@/lib/supabase/queries";
import { ProductDetailView } from "@/components/tienda/ProductDetailView";
import { formatCOP } from "@/lib/utils";
import { getPublicSiteUrl } from "@/lib/site-url";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

const baseUrl = getPublicSiteUrl();

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: "Producto no encontrado | alyshop",
    };
  }

  const primaryImage =
    product.images[0]?.url && product.images[0].url !== "/placeholder.png"
      ? product.images[0].url
      : `${baseUrl}/og-image.jpg`;
  const productUrl = `${baseUrl}/producto/${product.slug}`;
  const cleanSummary = product.description?.trim()
    ? product.description.trim().slice(0, 130)
    : product.category_name
    ? `Encuentra este artículo de ${product.category_name} disponible para entrega rápida`
    : "Disponible para envío rápido a Bogotá y toda Colombia";
  const seoDescription = `${product.name} por ${formatCOP(product.price)}. ${cleanSummary}. Pide fácil por WhatsApp en alyshop Colombia.`;

  return {
    title: product.name,
    description: seoDescription,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      type: "website",
      locale: "es_CO",
      siteName: "alyshop",
      url: productUrl,
      title: `${product.name} | ${formatCOP(product.price)} - alyshop Colombia`,
      description: seoDescription,
      images: [
        {
          url: primaryImage,
          width: 1200,
          height: 630,
          alt: `${product.name} - alyshop Colombia`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | ${formatCOP(product.price)}`,
      description: seoDescription,
      images: [primaryImage],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const [relatedProducts, settings] = await Promise.all([
    getRelatedProducts(product.category_id, product.id, 4),
    getStoreSettings(),
  ]);

  const whatsappNumber =
    settings?.whatsapp?.number || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "573213052913";

  // Product JSON-LD structured data for Google Rich Snippets
  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.name,
    image: product.images.map((img) => img.url),
    description: product.description,
    sku: product.sku || product.id,
    brand: {
      "@type": "Brand",
      name: product.brand || "alyshop",
    },
    offers: {
      "@type": "Offer",
      url: `${baseUrl}/producto/${product.slug}`,
      priceCurrency: "COP",
      price: product.price,
      itemCondition: "https://schema.org/NewCondition",
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: "alyshop Colombia",
      },
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: product.rating_avg.toString(),
      reviewCount: Math.max(1, product.rating_count).toString(),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailView
        product={product}
        relatedProducts={relatedProducts}
        whatsappNumber={whatsappNumber}
      />
    </>
  );
}
