import { NextResponse } from "next/server";
import { getAllActiveProducts, getStoreSettings } from "@/lib/supabase/queries";
import { getPublicSiteUrl } from "@/lib/site-url";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/promotions";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanText(value?: string | null, maxLen: number = 4500): string {
  if (!value) return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function toAbsoluteUrl(rawUrl: string, baseUrl: string): string {
  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    return rawUrl;
  }
  const normalized = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
  return `${baseUrl}${normalized}`;
}

export async function GET() {
  const baseUrl = getPublicSiteUrl();

  const [{ products, isLive }, settings] = await Promise.all([
    getAllActiveProducts(),
    getStoreSettings(),
  ]);

  const defaultShippingCost = Math.max(
    0,
    Math.round(Number(settings?.shipping?.default_cost ?? 0) || 0)
  );
  const storeName = settings?.store_info?.name || "alyshop";

  const activeProducts = isLive
    ? products.filter((p) => p.is_active !== false && Boolean(p.slug))
    : [];

  const itemsXml = activeProducts
    .map((product) => {
      const title = cleanText(product.name, 150);
      const description =
        cleanText(product.description, 4500) ||
        `${title} disponible en ${storeName} Colombia con envíos a Bogotá y todo el país. Pide fácil por WhatsApp.`;
      const link = `${baseUrl}/producto/${product.slug}`;

      const validImages = (product.images || [])
        .map((img) => img.url)
        .filter((url) => Boolean(url && url !== "/placeholder.png" && !url.startsWith("data:")))
        .map((url) => toAbsoluteUrl(url, baseUrl));

      const primaryImage = validImages[0] || `${baseUrl}/og-image.jpg`;
      const additionalImages = validImages.slice(1, 6);

      const hasCompareDiscount =
        typeof product.compare_price === "number" &&
        product.compare_price > product.price;

      const regularPrice = Math.round(
        hasCompareDiscount ? product.compare_price! : product.price
      );
      const salePrice = hasCompareDiscount ? Math.round(product.price) : null;

      const availability = product.stock > 0 ? "in_stock" : "out_of_stock";
      const brand = cleanText(product.brand, 70) || storeName;
      const productType = [product.category_name, product.subcategory]
        .map((part) => cleanText(part, 100))
        .filter(Boolean)
        .join(" > ");

      const shippingCost =
        product.price >= FREE_SHIPPING_THRESHOLD ? 0 : defaultShippingCost;

      const isAdultCategory =
        /sex|intimo|erotic/i.test(product.category_name || "") ||
        /sex|intimo|erotic/i.test(product.slug || "");

      const lines = [
        "    <item>",
        `      <g:id>${escapeXml(product.id)}</g:id>`,
        `      <g:title>${escapeXml(title)}</g:title>`,
        `      <g:description>${escapeXml(description)}</g:description>`,
        `      <g:link>${escapeXml(link)}</g:link>`,
        `      <g:image_link>${escapeXml(primaryImage)}</g:image_link>`,
        ...additionalImages.map(
          (imgUrl) =>
            `      <g:additional_image_link>${escapeXml(imgUrl)}</g:additional_image_link>`
        ),
        `      <g:availability>${availability}</g:availability>`,
        `      <g:price>${regularPrice} COP</g:price>`,
        ...(salePrice !== null
          ? [`      <g:sale_price>${salePrice} COP</g:sale_price>`]
          : []),
        `      <g:condition>new</g:condition>`,
        `      <g:brand>${escapeXml(brand)}</g:brand>`,
        `      <g:identifier_exists>no</g:identifier_exists>`,
        ...(productType
          ? [`      <g:product_type>${escapeXml(productType)}</g:product_type>`]
          : []),
        ...(isAdultCategory ? ["      <g:adult>yes</g:adult>"] : []),
        "      <g:shipping>",
        "        <g:country>CO</g:country>",
        `        <g:service>${escapeXml(
          shippingCost === 0 ? "Envío Gratis Colombia" : "Envío Nacional Colombia"
        )}</g:service>`,
        `        <g:price>${shippingCost} COP</g:price>`,
        "      </g:shipping>",
        "    </item>",
      ];

      return lines.join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${escapeXml(`${storeName} Colombia - Catálogo de Productos`)}</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>${escapeXml(
      "Catálogo oficial de papelería kawaii, cosméticos, perfumes, hogar y regalos en Colombia."
    )}</description>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
    },
  });
}
