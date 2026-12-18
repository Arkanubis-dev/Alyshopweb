import { Metadata } from "next";
import Link from "next/link";
import {
  ShieldCheck,
  UserCheck,
  Bell,
  Lock,
  Trash2,
  Mail,
  ExternalLink,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/tienda/WhatsAppIcon";

export const metadata: Metadata = {
  title: "Política de Privacidad y Eliminación de Datos",
  description:
    "Conoce cómo alyshop recopila, protege y utiliza tus datos personales en nuestra tienda web y aplicación Android, y cómo solicitar la eliminación de tu cuenta.",
  alternates: {
    canonical: "/privacidad",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "alyshop",
    url: "/privacidad",
    title: "Política de Privacidad | alyshop Colombia",
    description:
      "Política de privacidad y tratamiento de datos de alyshop Colombia.",
    images: ["/og-image.jpg"],
  },
};

const DATA_SECTIONS = [
  {
    icon: UserCheck,
    title: "1. Datos que recopilamos y finalidad",
    items: [
      {
        label: "Inicio de sesión con Google",
        detail:
          "Cuando inicias sesión con Google para gestionar tu perfil o confirmar una compra, recibimos tu nombre completo, dirección de correo electrónico y foto de perfil de Google. Se usan exclusivamente para autenticarte, asociar tus pedidos y agilizar futuras compras.",
      },
      {
        label: "Perfil de entrega y facturación",
        detail:
          "Los datos que guardas en Mi Cuenta o ingresas en el checkout (nombre, cédula o documento, teléfono celular, ciudad, barrio, dirección de entrega e indicaciones) se usan para preparar tu pedido, coordinar la entrega por WhatsApp y generar tu recibo de compra.",
      },
      {
        label: "Notificaciones push (App Android)",
        detail:
          "Si aceptas el permiso de notificaciones en la aplicación Android, registramos un token técnico de Firebase Cloud Messaging (FCM) vinculado a tu dispositivo (y a tu usuario si iniciaste sesión) únicamente para avisarte sobre promociones, ofertas y novedades de alyshop.",
      },
    ],
  },
  {
    icon: Lock,
    title: "2. Compartición con terceros y seguridad",
    items: [
      {
        label: "Proveedores tecnológicos esenciales",
        detail:
          "Utilizamos infraestructura segura de Supabase (autenticación y base de datos cifrada mediante HTTPS/TLS), Google Sign-In y Firebase Cloud Messaging. Solo compartimos tus datos de envío con la transportadora correspondiente cuando realizas un pedido.",
      },
      {
        label: "Cero venta de datos ni anuncios de terceros",
        detail:
          "alyshop no vende, alquila ni comercializa tus datos personales con terceros, ni integra redes publicitarias de seguimiento dentro de la aplicación.",
      },
    ],
  },
];

export default function PrivacidadPage() {
  return (
    <div className="py-10 md:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCE4EF] text-[#6D4BB8] text-xs font-extrabold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-[#F472A8]" />
            <span>Privacidad y Datos</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2E2A3B] tracking-tight">
            Política de Privacidad — alyshop
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590] max-w-2xl mx-auto leading-relaxed">
            Vigente para el sitio web{" "}
            <span className="font-semibold text-[#2E2A3B]">
              https://www.alyshopoficial.com
            </span>{" "}
            y la aplicación móvil oficial de{" "}
            <span className="font-semibold text-[#2E2A3B]">alyshop</span> para
            Android (paquete <code className="text-xs">co.alyshop.app</code>).
            Última actualización: diciembre de 2026.
          </p>
        </div>

        {/* Responsable */}
        <section className="bg-white rounded-3xl border border-[#F0E8F2] p-6 sm:p-8 shadow-xs space-y-3">
          <h2 className="text-lg font-extrabold text-[#2E2A3B]">
            Responsable del tratamiento de datos
          </h2>
          <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
            <strong className="text-[#2E2A3B]">alyshop Colombia</strong> (Bogotá,
            Colombia) es responsable del tratamiento de los datos personales
            suministrados a través de nuestra tienda online y aplicación móvil.
            Para cualquier consulta, rectificación o solicitud de eliminación,
            puedes escribirnos a{" "}
            <a
              href="mailto:admin@alyshopoficial.com"
              className="text-[#6D4BB8] font-bold underline"
            >
              admin@alyshopoficial.com
            </a>{" "}
            o por WhatsApp al{" "}
            <span className="font-semibold text-[#2E2A3B]">+57 321 305 2913</span>.
          </p>
        </section>

        {/* Secciones principales */}
        {DATA_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          return (
            <section
              key={sec.title}
              className="bg-white rounded-3xl border border-[#F0E8F2] p-6 sm:p-8 shadow-xs space-y-5"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-[#F5EDF7]">
                <div className="w-9 h-9 rounded-xl bg-[#FCE4EF] text-[#6D4BB8] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-extrabold text-[#2E2A3B]">
                  {sec.title}
                </h2>
              </div>

              <div className="space-y-4">
                {sec.items.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] p-4 space-y-1"
                  >
                    <h3 className="text-sm font-bold text-[#2E2A3B]">
                      {item.label}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        {/* Permisos de la App */}
        <section className="bg-white rounded-3xl border border-[#F0E8F2] p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#F5EDF7]">
            <div className="w-9 h-9 rounded-xl bg-[#FCE4EF] text-[#6D4BB8] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-extrabold text-[#2E2A3B]">
              3. Permisos solicitados en la App Android
            </h2>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-[#7A7590] list-disc pl-5 leading-relaxed">
            <li>
              <strong className="text-[#2E2A3B]">Acceso a Internet:</strong>{" "}
              indispensable para mostrar el catálogo actualizado, precios,
              carrito y gestionar pedidos.
            </li>
            <li>
              <strong className="text-[#2E2A3B]">
                Notificaciones (opcional):
              </strong>{" "}
              se solicita únicamente para enviarte avisos de promociones y
              lanzamientos. Puedes revocarlo en cualquier momento desde{" "}
              <em>Ajustes → Aplicaciones → alyshop → Notificaciones</em> en tu
              celular.
            </li>
          </ul>
        </section>

        {/* Eliminación de cuenta y datos (Requisito Google Play) */}
        <section
          id="eliminar-cuenta"
          className="bg-gradient-to-br from-[#FFF5F9] via-white to-[#FAF5FB] rounded-3xl border border-[#F472A8]/40 p-6 sm:p-8 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#F0E8F2]">
            <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-extrabold text-[#2E2A3B]">
              4. Cómo eliminar tu cuenta y tus datos
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
            Puedes solicitar o ejecutar la eliminación completa de tu cuenta de
            cliente y de tus datos de perfil en cualquier momento mediante
            cualquiera de estas dos vías:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#2E2A3B]">
                Vía 1: Directo desde la app o la web
              </h3>
              <p className="text-xs text-[#7A7590] leading-relaxed">
                Inicia sesión con tu cuenta de Google en{" "}
                <strong className="text-[#2E2A3B]">Mi Cuenta</strong>, ve al
                final de la página y presiona{" "}
                <strong className="text-[#2E2A3B]">
                  &ldquo;Eliminar mi cuenta y datos&rdquo;
                </strong>
                . Tu cuenta, perfil guardado y tokens de notificación se
                eliminarán de inmediato.
              </p>
              <Link
                href="/mi-cuenta"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D4BB8] hover:text-[#F472A8]"
              >
                <span>Ir a Mi Cuenta</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#2E2A3B]">
                Vía 2: Solicitud por correo electrónico
              </h3>
              <p className="text-xs text-[#7A7590] leading-relaxed">
                Envía un correo a{" "}
                <strong className="text-[#2E2A3B]">
                  admin@alyshopoficial.com
                </strong>{" "}
                desde el Gmail registrado con el asunto{" "}
                <em>&ldquo;Eliminar mi cuenta alyshop&rdquo;</em>. Procesaremos
                tu solicitud en un máximo de 5 días hábiles.
              </p>
              <a
                href="mailto:admin@alyshopoficial.com?subject=Eliminar%20mi%20cuenta%20alyshop"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D4BB8] hover:text-[#F472A8]"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>admin@alyshopoficial.com</span>
              </a>
            </div>
          </div>

          <p className="text-[11px] text-[#7A7590] leading-relaxed">
            <strong>Datos que se eliminan:</strong> cuenta de autenticación,
            nombre, cédula, teléfono, dirección guardada y tokens de
            notificaciones push vinculados a tu usuario.{" "}
            <strong>Retención legal:</strong> los comprobantes históricos de
            pedidos ya realizados podrán conservarse únicamente por el tiempo
            exigido por ley contable, tributaria o de garantías vigentes.
          </p>
        </section>

        {/* Contacto rápido */}
        <div className="bg-white rounded-3xl border border-[#F0E8F2] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-[#2E2A3B]">
              ¿Tienes preguntas sobre tu privacidad?
            </h3>
            <p className="text-xs sm:text-sm text-[#7A7590]">
              Escríbenos a admin@alyshopoficial.com o directamente por WhatsApp.
            </p>
          </div>
          <a
            href="https://wa.me/573213052913?text=Hola%20alyshop,%20tengo%20una%20consulta%20sobre%20privacidad%20y%20datos"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs sm:text-sm font-bold shadow-xs shrink-0"
          >
            <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
            <span>Contactar soporte</span>
          </a>
        </div>
      </div>
    </div>
  );
}
