import { headers } from "next/headers";

export const DEFAULT_SITE_URL = "https://www.alyshopoficial.com";

function normalizePublicUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  if (/localhost|127\.0\.0\.1/i.test(trimmed)) return null;
  return trimmed;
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
    if (host && !/localhost|127\.0\.0\.1/i.test(host)) {
      const proto =
        hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
      return `${proto}://${host}`;
    }
  } catch {
    // Ignorar si se invoca fuera de una petición HTTP
  }

  return DEFAULT_SITE_URL;
}
