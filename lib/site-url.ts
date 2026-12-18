import { headers } from "next/headers";

export const DEFAULT_SITE_URL = "https://alyshopoficial.com";

function normalizePublicUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  if (/localhost|127\.0\.0\.1|alyshopweb(?:-bay)?\.vercel\.app/i.test(trimmed)) return null;
  return trimmed
    .replace(/^http:\/\/alyshopoficial\.com/i, "https://alyshopoficial.com")
    .replace(/^https?:\/\/www\.alyshopoficial\.com/i, "https://alyshopoficial.com");
}

/**
 * Devuelve la URL pública canónica de alyshop sin caer en localhost ni dominios antiguos.
 */
export function getPublicSiteUrl(): string {
  return normalizePublicUrl(process.env.NEXT_PUBLIC_SITE_URL) || DEFAULT_SITE_URL;
}

/**
 * Resuelve la URL pública del sitio a partir de la configuración o los headers del request.
 */
export async function resolveRequestSiteUrl(): Promise<string> {
  const configured = normalizePublicUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) return configured;

  try {
    const hdrs = await headers();
    const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    const host = rawHost.split(",")[0]?.trim();
    if (host && !/localhost|127\.0\.0\.1|alyshopweb(?:-bay)?\.vercel\.app/i.test(host)) {
      const normalizedHost = host.replace(/^www\.alyshopoficial\.com$/i, "alyshopoficial.com");
      const proto =
        normalizedHost.toLowerCase() === "alyshopoficial.com"
          ? "https"
          : hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
      return `${proto}://${normalizedHost}`;
    }
  } catch {
    // Ignorar si se invoca fuera de una petición HTTP
  }

  return DEFAULT_SITE_URL;
}
