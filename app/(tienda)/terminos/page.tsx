import { Metadata } from "next";
import Link from "next/link";
import {
  FileText,
  ShoppingBag,
  Truck,
  RotateCcw,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/tienda/WhatsAppIcon";

export const metadata: Metadata = {
  title: "Términos y Condiciones del Servicio",
  description:
    "Términos y condiciones de uso de la tienda online y aplicación Android alyshop Colombia: compras, envíos gratis desde $90.000, cupones, garantías y soporte.",
  alternates: {
    canonical: "/terminos",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "alyshop",
    url: "/terminos",
    title: "Términos y Condiciones | alyshop Colombia",
    description:
      "Términos y condiciones de compra y envíos en alyshop Colombia.",
    images: ["/og-image.jpg"],
  },
};

const TERMS_SECTIONS = [
  {
    icon: ShoppingBag,
    title: "1. Uso de la tienda y catálogo",
    body: "alyshop ofrece productos de hogar, cocina, belleza, tecnología, papelería y mascotas en Colombia a través de https://alyshopoficial.com y su aplicación Android (paquete co.alyshop.app). Todos los precios se expresan en pesos colombianos (COP) e incluyen disponibilidad sujeta a inventario real al momento de confirmar el pedido.",
  },
  {
    icon: Truck,
    title: "2. Proceso de compra, pagos y envíos",
    body: "Al finalizar tu pedido en el carrito, se genera un código de factura (ej. ALY-0001) y un enlace de seguimiento. Los pagos se coordinan directamente con nuestro equipo vía WhatsApp (+57 321 305 2913) mediante transferencia (Nequi, Daviplata, Bancolombia/PSE) o pago contra entrega en zonas cubiertas. Los pedidos iguales o superiores a $90.000 COP aplican para envío gratis a nivel nacional según cobertura de transportadora.",
  },
  {
    icon: RotateCcw,
    title: "3. Garantías, cambios y derecho de retracto",
    body: "Todos nuestros productos cuentan con garantía por defectos de fábrica reportados dentro de los primeros 5 días hábiles posteriores a la entrega. De conformidad con el Estatuto del Consumidor en Colombia (Ley 1480 de 2011), podrás ejercer el derecho de retracto dentro de los 5 días hábiles siguientes a la recepción de productos elegibles sin uso y en su empaque original, asumiendo los costos de devolución aplicables.",
  },
  {
    icon: ShieldCheck,
    title: "4. Cuentas, cupones y reseñas de usuarios",
    body: "Los cupones promocionales están sujetos a vigencia, monto mínimo y límite de usos configurados en cada campaña. Las reseñas y fotografías publicadas deben corresponder a compras verificadas reales; alyshop podrá moderar o retirar contenido ofensivo o fraudulento. Puedes consultar el tratamiento de tus datos y cómo eliminar tu cuenta en nuestra Política de Privacidad.",
  },
];

export default function TerminosPage() {
  return (
    <div className="py-10 md:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCE4EF] text-[#6D4BB8] text-xs font-extrabold uppercase tracking-wider">
            <FileText className="w-4 h-4 text-[#F472A8]" />
            <span>Condiciones del Servicio</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2E2A3B] tracking-tight">
            Términos y Condiciones — alyshop
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590] max-w-2xl mx-auto leading-relaxed">
            Aplicable a compras y uso de{" "}
            <strong className="text-[#2E2A3B]">https://alyshopoficial.com</strong>{" "}
            y la aplicación móvil <strong className="text-[#2E2A3B]">alyshop</strong>{" "}
            (<code>co.alyshop.app</code>). Última actualización: diciembre de 2026.
          </p>
        </div>

        <div className="space-y-5">
          {TERMS_SECTIONS.map((sec) => {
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
              Contacto comercial y legal
            </h3>
            <p className="text-xs sm:text-sm text-[#7A7590]">
              Escríbenos a{" "}
              <a
                href="mailto:admin@alyshopoficial.com"
                className="text-[#6D4BB8] font-bold underline"
              >
                admin@alyshopoficial.com
              </a>{" "}
              o revisa nuestra{" "}
              <Link href="/devoluciones" className="text-[#6D4BB8] font-bold underline">
                Política de Devoluciones
              </Link>{" "}
              y{" "}
              <Link href="/privacidad" className="text-[#6D4BB8] font-bold underline">
                Política de Privacidad
              </Link>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            <Link
              href="/soporte"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FAF5FB] border border-[#F0E8F2] text-xs font-bold text-[#6D4BB8]"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Soporte / PQRS</span>
            </Link>
            <a
              href="https://wa.me/573213052913"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#25D366] text-white text-xs font-bold"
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
