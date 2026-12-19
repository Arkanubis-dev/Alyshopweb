import type { Metadata, Viewport } from "next";
import { Pacifico, Nunito } from "next/font/google";
import { getAdminSettingsAction } from "@/app/actions/settings";
import { generateThemeCSS } from "@/lib/theme-palettes";
import { getPublicSiteUrl } from "@/lib/site-url";
import "./globals.css";

const pacifico = Pacifico({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pacifico",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

const baseUrl = getPublicSiteUrl();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#E85D04",
};

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "alyshop | Papelería Kawaii, Cosméticos, Perfumes y Regalos en Colombia",
    template: "%s | alyshop Colombia",
  },
  description:
    "Tienda online en Colombia con papelería kawaii, cosméticos, perfumes, cuidado personal, hogar y regalos personalizados en Bogotá. Envíos rápidos a todo el país y pedidos fáciles por WhatsApp.",
  keywords: [
    "papelería kawaii colombia",
    "regalos personalizados bogota",
    "cosméticos y perfumes colombia",
    "tienda online colombia",
    "detalles personalizados colombia",
    "alyshop colombia",
    "artículos de belleza bogota",
    "juguetes y papelería bogota",
    "compras seguras whatsapp colombia",
  ],
  authors: [{ name: "alyshop Colombia", url: baseUrl }],
  creator: "alyshop",
  publisher: "alyshop",
  applicationName: "alyshop",
  openGraph: {
    type: "website",
    locale: "es_CO",
    url: baseUrl,
    siteName: "alyshop",
    title: "alyshop | Papelería Kawaii, Cosméticos, Perfumes y Regalos Personalizados",
    description:
      "Descubre papelería kawaii, cosméticos, perfumes y regalos personalizados en Colombia. Envíos a Bogotá y todo el país con atención directa vía WhatsApp.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "alyshop Colombia - Papelería Kawaii, Cosméticos, Perfumes y Regalos Personalizados",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "alyshop | Papelería Kawaii, Cosméticos y Regalos en Colombia",
    description:
      "Papelería kawaii, cosméticos, perfumes y regalos personalizados con envíos a toda Colombia y pedidos por WhatsApp.",
    images: ["/og-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico", type: "image/x-icon", sizes: "48x48" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
  },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getAdminSettingsAction();
  const themeCSS = generateThemeCSS(settings);

  const socialProfiles = [
    settings?.instagram_url,
    settings?.facebook_url,
    settings?.tiktok_url,
  ].filter((url): url is string => Boolean(url && url.trim()));

  const logoSrc = settings?.logo_url?.trim()
    ? settings.logo_url.trim()
    : `${baseUrl}/icon.png`;

  const jsonLdOrg = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: settings?.name || "alyshop",
    url: baseUrl,
    logo: logoSrc,
    image: `${baseUrl}/og-image.jpg`,
    email: "admin@alyshopoficial.com",
    description:
      settings?.slogan ||
      "Tienda online en Colombia con papelería kawaii, cosméticos, perfumes y regalos personalizados en Bogotá y envíos a todo el país.",
    telephone: `+${settings?.whatsapp_number || "573213052913"}`,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: `+${settings?.whatsapp_number || "573213052913"}`,
      contactType: "customer service",
      areaServed: "CO",
      availableLanguage: ["es"],
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: settings?.city || "Bogotá",
      addressCountry: "CO",
    },
    currenciesAccepted: "COP",
    paymentAccepted: "Transferencia Bancaria, Pago contra entrega, Nequi, Daviplata",
    priceRange: "$$",
    ...(socialProfiles.length > 0 ? { sameAs: socialProfiles } : {}),
  };

  const jsonLdWebsite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: settings?.name || "alyshop",
    url: baseUrl,
    inLanguage: "es-CO",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/buscar?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html
      lang="es"
      className={`${pacifico.variable} ${nunito.variable} h-full scroll-smooth antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebsite) }}
        />
        <style
          id="dynamic-theme-styles"
          dangerouslySetInnerHTML={{
            __html: themeCSS,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FFFBF7] text-[#2E2A3B] font-sans selection:bg-[#FCE4EF] selection:text-[#E85D04]">
        {children}
      </body>
    </html>
  );
}
