import { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getPublicSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/categoria/",
          "/producto/",
          "/buscar",
          "/preguntas-frecuentes",
          "/soporte",
          "/privacidad",
          "/terminos",
        ],
        disallow: ["/admin/", "/api/", "/pedido/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
