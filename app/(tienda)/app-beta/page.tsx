import type { Metadata } from "next";
import Image from "next/image";
import { Smartphone } from "lucide-react";
import { BetaTesterSignupView } from "@/components/tienda/BetaTesterSignupView";

export const metadata: Metadata = {
  title: "App Android Beta — Descarga y Gana Recompensas",
  description:
    "Inscribe tu correo para descargar la app Android Beta de alyshop en Google Play y gana cupones y recompensas exclusivas dentro de la tienda.",
  alternates: {
    canonical: "/app-beta",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "alyshop",
    url: "/app-beta",
    title: "App Beta alyshop — Prueba primero y gana cupones y recompensas",
    description:
      "Deja tu correo de Gmail para recibir el enlace de Google Play Beta Tester y obtén beneficios exclusivos en alyshop.",
    images: ["/app-beta-banner.jpg"],
  },
};

export default function AppBetaPage() {
  return (
    <div className="py-8 md:py-14">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCE4EF] text-[#6D4BB8] text-xs font-extrabold uppercase tracking-wider">
            <Smartphone className="w-4 h-4 text-[#F472A8]" />
            <span>Programa Oficial de Beta Testers</span>
          </div>
          <div className="flex justify-center pt-1">
            <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-md border border-[#EADDF2]">
              <Image
                src="/icons/alyshop-logo.png"
                alt="App oficial alyshop"
                width={64}
                height={64}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2E2A3B] tracking-tight">
            ¡Sé de los primeros en probar la App de alyshop y gana recompensas!
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590] max-w-2xl mx-auto leading-relaxed">
            Nuestra aplicación Android está en etapa{" "}
            <strong className="text-[#6D4BB8]">Beta privada</strong>. Déjanos
            inscrito tu correo y te enviaremos ahí mismo el enlace de descarga en
            Google Play como Beta Tester para que disfrutes{" "}
            <strong className="text-[#2E2A3B]">
              cupones de descuento, regalos y recompensas especiales
            </strong>{" "}
            dentro de la app.
          </p>
        </div>

        <BetaTesterSignupView />
      </div>
    </div>
  );
}
