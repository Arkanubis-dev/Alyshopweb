import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getProductsByCategory } from "@/lib/supabase/queries";
import { CategoryView } from "@/components/tienda/CategoryView";
import { getPublicSiteUrl } from "@/lib/site-url";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

const baseUrl = getPublicSiteUrl();

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { category } = await getProductsByCategory(slug);

  const title =
    slug === "todos"
      ? "Catálogo Completo: Papelería Kawaii, Cosméticos, Perfumes y Regalos"
      : category?.name
      ? `${category.name} en Colombia | Comprar Online`
      : "Categoría de Productos";

  const description =
    slug === "todos"
      ? "Explora todo nuestro catálogo de papelería kawaii, cosméticos, perfumes, regalos personalizados, hogar y tecnología en Colombia. Pide fácil por WhatsApp."
      : `Compra ${
          category?.name || "productos seleccionados"
        } en alyshop Colombia. Envíos rápidos a Bogotá y todo el país, pagos seguros y atención directa por WhatsApp.`;

  const canonicalUrl = `${baseUrl}/categoria/${slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | alyshop Colombia`,
      description,
      url: canonicalUrl,
      siteName: "alyshop",
      locale: "es_CO",
      type: "website",
      images: [
        {
          url: `${baseUrl}/og-image.jpg`,
          width: 1200,
          height: 630,
          alt: `${category?.name || "Catálogo"} - alyshop Colombia`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | alyshop Colombia`,
      description,
      images: [`${baseUrl}/og-image.jpg`],
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const [categories, { category, products }] = await Promise.all([
    getCategories(),
    getProductsByCategory(slug),
  ]);

  if (!category && slug !== "todos") {
    notFound();
  }

  const categoryName = slug === "todos" ? "Todos los productos" : category?.name || "Categoría";

  // BreadcrumbList JSON-LD schema
  const jsonLd = {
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
        name: categoryName,
        item: `${baseUrl}/categoria/${slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CategoryView
        category={category}
        initialProducts={products}
        categories={categories}
        slug={slug}
      />
    </>
  );
}
