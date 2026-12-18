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
          "/feed/",
          "/app-beta",
          "/preguntas-frecuentes",
          "/soporte",
          "/devoluciones",
          "/privacidad",
          "/terminos",
        ],
        disallow: [
          "/admin/",
          "/api/",
          "/auth/",
          "/pedido/",
          "/checkout",
          "/mi-cuenta",
          "/carrito",
          "/favoritos",
          "/buscar",
        ],
      },
    ],
    host: baseUrl,
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
