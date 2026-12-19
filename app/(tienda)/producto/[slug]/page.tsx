import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCategories,
  getProductBySlug,
  getRelatedProducts,
  getStoreSettings,
} from "@/lib/supabase/queries";
import { ProductDetailView } from "@/components/tienda/ProductDetailView";
import { getProductReviewsAction } from "@/app/actions/reviews";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/promotions";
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

  const [relatedProducts, settings, categories, reviewsData] = await Promise.all([
    getRelatedProducts(product.category_id, product.id, 4),
    getStoreSettings(),
    getCategories(),
    getProductReviewsAction(product.id),
  ]);

  const categorySlug =
    categories.find((c) => c.id === product.category_id)?.slug || "todos";

  const whatsappNumber =
    settings?.whatsapp?.number || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "573213052913";

  const productImages = product.images
    .map((img) => img.url)
    .filter((url) => Boolean(url && url !== "/placeholder.png"))
    .map((url) => (url.startsWith("http") ? url : `${baseUrl}${url}`));

  const priceValidUntil = `${new Date().getFullYear() + 1}-12-31`;
  const parsedCreatedAt = product.created_at ? new Date(product.created_at) : null;
  const validFrom =
    parsedCreatedAt && !Number.isNaN(parsedCreatedAt.getTime())
      ? parsedCreatedAt.toISOString().split("T")[0]
      : `${new Date().getFullYear()}-01-01`;

  const configuredShippingCost = Number(settings?.shipping?.default_cost);
  const shippingRateValue =
    product.price >= FREE_SHIPPING_THRESHOLD
      ? 0
      : Number.isFinite(configuredShippingCost) && configuredShippingCost > 0
        ? configuredShippingCost
        : 12000;

  const effectiveRatingCount =
    reviewsData.count > 0 ? reviewsData.count : product.rating_count;
  const effectiveRatingAvg =
    reviewsData.count > 0 ? reviewsData.avg : product.rating_avg;

  const schemaReviews = reviewsData.reviews
    .filter((r) => Boolean(r.comment && r.comment.trim()))
    .slice(0, 5)
    .map((r) => {
      const reviewDate = r.created_at ? new Date(r.created_at) : null;
      return {
        "@type": "Review",
        author: {
          "@type": "Person",
          name: r.customer_name || "Cliente alyshop",
        },
        ...(reviewDate && !Number.isNaN(reviewDate.getTime())
          ? { datePublished: reviewDate.toISOString().split("T")[0] }
          : {}),
        reviewBody: r.comment.trim(),
        reviewRating: {
          "@type": "Rating",
          ratingValue: r.rating,
          bestRating: 5,
          worstRating: 1,
        },
      };
    });

  // Product JSON-LD structured data for Google Rich Snippets & Merchant Listings
  const jsonLdProduct = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: productImages.length > 0 ? productImages : [`${baseUrl}/og-image.jpg`],
    description:
      product.description?.trim() ||
      `${product.name} disponible en alyshop Colombia con envíos seguros a todo el país.`,
    sku: product.sku || product.id,
    brand: {
      "@type": "Brand",
      name: product.brand || "alyshop",
    },
    ...(product.category_name ? { category: product.category_name } : {}),
    offers: {
      "@type": "Offer",
      url: `${baseUrl}/producto/${product.slug}`,
      priceCurrency: "COP",
      price: product.price,
      validFrom,
      priceValidUntil,
      itemCondition: "https://schema.org/NewCondition",
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: shippingRateValue,
          currency: "COP",
        },
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "CO",
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: 0,
            maxValue: 1,
            unitCode: "DAY",
          },
          transitTime: {
            "@type": "QuantitativeValue",
            minValue: 1,
            maxValue: 5,
            unitCode: "DAY",
          },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "CO",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 30,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
        merchantReturnLink: `${baseUrl}/devoluciones`,
      },
      seller: {
        "@type": "Organization",
        name: "alyshop Colombia",
        url: baseUrl,
      },
    },
    ...(effectiveRatingCount > 0 && effectiveRatingAvg > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(effectiveRatingAvg).toFixed(1),
            reviewCount: effectiveRatingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(schemaReviews.length > 0 ? { review: schemaReviews } : {}),
  };

  const jsonLdBreadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Inicio",
        item: baseUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: product.category_name || "Catálogo",
        item: `${baseUrl}/categoria/${categorySlug}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `${baseUrl}/producto/${product.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdProduct) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }}
      />
      <ProductDetailView
        product={product}
        relatedProducts={relatedProducts}
        whatsappNumber={whatsappNumber}
      />
    </>
  );
}
