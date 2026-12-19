import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "alyshop | Papelería Kawaii, Cosméticos, Perfumes y Regalos",
    short_name: "alyshop",
    description:
      "Tienda online en Colombia con papelería kawaii, cosméticos, perfumes y regalos personalizados en Bogotá.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#6D4BB8",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/favicon.ico",
        sizes: "48x48",
        type: "image/x-icon",
      },
    ],
  };
}
