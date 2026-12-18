import { MetadataRoute } from "next";
import { getAllActiveProducts, getCategories } from "@/lib/supabase/queries";
import { getPublicSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getPublicSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/categoria/todos`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/app-beta`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/preguntas-frecuentes`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/soporte`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/devoluciones`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacidad`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/terminos`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  try {
    const [categories, { products, isLive }] = await Promise.all([
      getCategories(),
      getAllActiveProducts(),
    ]);

    const seenCategorySlugs = new Set<string>(["todos"]);
    const categoryRoutes: MetadataRoute.Sitemap = categories
      .filter((cat) => {
        if (!cat.slug || seenCategorySlugs.has(cat.slug)) return false;
        seenCategorySlugs.add(cat.slug);
        return cat.is_active !== false;
      })
      .map((cat) => ({
        url: `${baseUrl}/categoria/${cat.slug}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.85,
      }));

    const seenProductSlugs = new Set<string>();
    const productRoutes: MetadataRoute.Sitemap = (isLive ? products : [])
      .filter((prod) => {
        if (!prod.slug || seenProductSlugs.has(prod.slug)) return false;
        seenProductSlugs.add(prod.slug);
        return prod.is_active !== false;
      })
      .map((prod) => ({
        url: `${baseUrl}/producto/${prod.slug}`,
        lastModified: new Date(prod.created_at || now),
        changeFrequency: "weekly",
        priority: 0.8,
      }));

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch (err) {
    console.error("Error generating sitemap:", err);
    return staticRoutes;
  }
}
