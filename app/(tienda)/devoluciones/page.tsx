import { Metadata } from "next";
import Link from "next/link";
import {
  ShieldCheck,
  RotateCcw,
  Camera,
  Truck,
  Wallet,
  AlertCircle,
  Mail,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/tienda/WhatsAppIcon";

export const metadata: Metadata = {
  title: "Política de Devoluciones, Cambios y Reembolsos",
  description:
    "Compra Protegida en alyshop Colombia: hasta 30 días para reportar daños, errores o gestionar devoluciones y reembolsos por Nequi, Daviplata o transferencia.",
  alternates: {
    canonical: "/devoluciones",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "alyshop",
    url: "/devoluciones",
    title: "Política de Devoluciones y Reembolsos | alyshop Colombia",
    description:
      "Conoce cómo funcionan nuestras devoluciones, garantías de 30 días, validaciones con evidencia y reembolsos en Colombia.",
    images: ["/og-image.jpg"],
  },
};

const RETURN_SECTIONS = [
  {
    icon: ShieldCheck,
    title: "1. Garantía Compra Protegida (hasta 30 días)",
    body: "Queremos que compres con total tranquilidad. En alyshop cuentas con hasta 30 días calendario desde la fecha en que recibes tu pedido para reportar defectos de fábrica, daños durante el transporte o errores en tu envío, y con 5 días hábiles para ejercer el derecho de retracto legal en Colombia (Ley 1480 de 2011) en artículos elegibles sin uso.",
  },
  {
    icon: Truck,
    title: "2. ¿Cuándo el envío de devolución es 100% gratis?",
    body: "alyshop asume el 100% del costo de retorno o reposición cuando: (a) el producto llegó roto, averiado o con falla de funcionamiento; (b) recibiste una referencia, color o cantidad diferente a la solicitada; o (c) el paquete se extravió o superó el plazo máximo de entrega sin solución de la transportadora. Si la devolución es por cambio de opinión en un producto en perfecto estado y sellado, el flete de retorno corre por cuenta del comprador.",
  },
  {
    icon: Camera,
    title: "3. Validación rápida paso a paso (con fotos o video)",
    body: "Para aprobar tu caso en el menor tiempo posible: (1) Toma fotos claras o un video corto al abrir el paquete donde se vea el estado del producto, la falla o la etiqueta de la caja; (2) Escríbenos por WhatsApp (+57 321 305 2913), correo (admin@alyshopoficial.com) o desde nuestra sección de Soporte indicando tu código de factura (ej. ALY-0001); (3) Validamos la evidencia en 24 a 48 horas hábiles. En daños evidentes de menor valor, alyshop puede aprobar reposición o reembolso directo sin exigir envío de regreso.",
  },
  {
    icon: Wallet,
    title: "4. Plazos y métodos de reembolso en Colombia",
    body: "Una vez verificada la evidencia o recibido el producto devuelto en nuestra sede de Bogotá, realizamos tu reembolso en 1 a 5 días hábiles mediante transferencia a Nequi, Daviplata, Bancolombia o cuenta bancaria nacional. Si lo prefieres, puedes elegir cambio inmediato por otro artículo o un cupón por el 100% del valor para tu próxima compra.",
  },
  {
    icon: AlertCircle,
    title: "5. Condiciones y artículos con restricción higiénica",
    body: "Para devoluciones por cambio o retracto, el artículo debe estar nuevo, sin uso, con etiquetas y en su empaque original completo. Por normas de higiene, salud y personalización, no aceptan devolución por gusto una vez destapados o usados (salvo defecto de fábrica comprobado al recibirlo): cosméticos y maquillaje abiertos, perfumes sin celofán o ya atomizados, productos de cuidado íntimo sin sello intacto y regalos personalizados hechos bajo pedido.",
  },
];

export default function DevolucionesPage() {
  return (
    <div className="py-10 md:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCE4EF] text-[#6D4BB8] text-xs font-extrabold uppercase tracking-wider">
            <RotateCcw className="w-4 h-4 text-[#F472A8]" />
            <span>Compra Protegida en Colombia</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2E2A3B] tracking-tight">
            Política de Devoluciones y Reembolsos
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590] max-w-2xl mx-auto leading-relaxed">
            Respaldamos tus compras en{" "}
            <strong className="text-[#2E2A3B]">https://alyshopoficial.com</strong> y
            en nuestra aplicación móvil con un proceso claro de validación, cambio y
            devolución de dinero. Última actualización: diciembre de 2026.
          </p>
        </div>

        {/* Highlights Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 shadow-2xs text-center space-y-1">
            <p className="text-lg font-black text-[#6D4BB8]">30 días</p>
            <p className="text-xs text-[#7A7590]">
              De cobertura por daños, errores o garantía
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 shadow-2xs text-center space-y-1">
            <p className="text-lg font-black text-[#F472A8]">24–48 h</p>
            <p className="text-xs text-[#7A7590]">
              Validación rápida con foto o video
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 shadow-2xs text-center space-y-1">
            <p className="text-lg font-black text-[#25D366]">1–5 días hábiles</p>
            <p className="text-xs text-[#7A7590]">
              Reembolso vía Nequi, Daviplata o banco
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {RETURN_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <section
                key={sec.title}
                className="bg-white rounded-3xl border border-[#F0E8F2] p-6 sm:p-8 shadow-xs space-y-3"
              >
                <div className="flex items-center gap-2.5 pb-2 border-b border-[#F5EDF7]">
                  <div className="w-9 h-9 rounded-xl bg-[#FCE4EF] text-[#6D4BB8] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#2E2A3B]">
                    {sec.title}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
                  {sec.body}
                </p>
              </section>
            );
          })}
        </div>

        <div className="bg-white rounded-3xl border border-[#F0E8F2] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-[#2E2A3B]">
              ¿Necesitas radicar una devolución o garantía?
            </h3>
            <p className="text-xs sm:text-sm text-[#7A7590]">
              Ten a mano tu código de pedido (<code>ALY-...</code>) y evidencia en foto
              o video. Te atendemos de inmediato.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 shrink-0">
            <Link
              href="/soporte"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EEEAFB] hover:bg-[#6D4BB8] text-[#6D4BB8] hover:text-white text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Radicar en Soporte</span>
            </Link>
            <a
              href="https://wa.me/573213052913?text=Hola%20alyshop,%20quiero%20gestionar%20una%20devoluci%C3%B3n%20o%20garant%C3%ADa%20de%20mi%20pedido"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold transition-colors"
            >
              <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
