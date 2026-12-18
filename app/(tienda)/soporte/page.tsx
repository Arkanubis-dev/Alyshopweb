import { Metadata } from "next";
import { ShieldCheck, Mail, Clock } from "lucide-react";
import { WhatsAppIcon } from "@/components/tienda/WhatsAppIcon";
import { SupportFormView } from "@/components/tienda/SupportFormView";

export const metadata: Metadata = {
  title: "Soporte, Quejas y Reclamos (PQRS)",
  description:
    "Envía solicitudes, consultas sobre pedidos, garantías, quejas o reclamos directamente a alyshop Colombia.",
  alternates: {
    canonical: "/soporte",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "alyshop",
    url: "/soporte",
    title: "Soporte y Atención al Cliente | alyshop Colombia",
    description:
      "Canal oficial de soporte, PQRS, cambios y garantías de alyshop en Colombia.",
    images: ["/og-image.jpg"],
  },
};

export default function SoportePage() {
  return (
    <div className="py-10 md:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCE4EF] text-[#6D4BB8] text-xs font-extrabold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-[#F472A8]" />
            <span>Atención al Cliente & PQRS</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2E2A3B] tracking-tight">
            Soporte, Quejas y Reclamos
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590] max-w-2xl mx-auto leading-relaxed">
            ¿Tienes una duda sobre un producto, garantía, cambio, queja o
            solicitud especial? Radícala aquí y llegará directamente a nuestro
            correo oficial{" "}
            <strong className="text-[#2E2A3B]">admin@alyshopoficial.com</strong>.
          </p>
        </div>

        <SupportFormView />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#6D4BB8] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-extrabold text-[#2E2A3B]">Correo directo</h3>
              <a
                href="mailto:admin@alyshopoficial.com"
                className="text-xs text-[#6D4BB8] hover:underline break-all"
              >
                admin@alyshopoficial.com
              </a>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 flex items-start gap-3">
            <WhatsAppIcon className="w-5 h-5 text-[#25D366] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-extrabold text-[#2E2A3B]">WhatsApp</h3>
              <a
                href="https://wa.me/573213052913"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#6D4BB8] hover:underline"
              >
                +57 321 305 2913
              </a>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#F472A8] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-extrabold text-[#2E2A3B]">Tiempo de respuesta</h3>
              <p className="text-xs text-[#7A7590]">Menos de 24 horas hábiles</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
