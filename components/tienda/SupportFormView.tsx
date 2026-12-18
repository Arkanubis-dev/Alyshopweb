"use client";

import { useEffect, useState } from "react";
import {
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  User,
  Phone,
  ShoppingBag,
} from "lucide-react";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { submitSupportTicketAction, SupportTicketInput } from "@/app/actions/support";
import {
  CustomerOrderSummary,
  getCurrentCustomerProfileAction,
} from "@/app/actions/customer-profile";

const TICKET_OPTIONS: { value: SupportTicketInput["type"]; label: string }[] = [
  { value: "consulta", label: "Consulta o solicitud general" },
  { value: "pedido", label: "Seguimiento o novedad con un pedido" },
  { value: "garantia", label: "Garantía, devolución o cambio" },
  { value: "queja", label: "Queja o reclamo (PQRS)" },
  { value: "sugerencia", label: "Sugerencia o felicitación" },
];

export function SupportFormView() {
  const [type, setType] = useState<SupportTicketInput["type"]>("consulta");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [orderCode, setOrderCode] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot

  const [recentOrders, setRecentOrders] = useState<CustomerOrderSummary[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const state = await getCurrentCustomerProfileAction();
        if (!active || !state.authenticated || !state.profile) return;
        setName((prev) => prev || state.profile?.full_name || "");
        setEmail((prev) => prev || state.profile?.email || "");
        setPhone((prev) => prev || state.profile?.phone || "");
        setRecentOrders(state.orders || []);
      } catch {
        // Ignorar si no está autenticado
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);

    const res = await submitSupportTicketAction({
      type,
      name,
      email,
      phone,
      orderCode,
      subject,
      message,
      website,
    });

    if (res.success && res.ticketId) {
      setCreatedTicketId(res.ticketId);
      setSubject("");
      setMessage("");
    } else {
      setError(res.error || "No pudimos enviar tu solicitud.");
    }
    setSending(false);
  };

  if (createdTicketId) {
    return (
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 sm:p-10 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FCE4EF] text-[#6D4BB8] text-xs font-extrabold">
            Radicado {createdTicketId}
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[#2E2A3B]">
            ¡Recibimos tu solicitud correctamente!
          </h2>
          <p className="text-xs sm:text-sm text-[#7A7590] max-w-md mx-auto leading-relaxed">
            Enviamos tu caso a nuestro correo corporativo{" "}
            <strong className="text-[#2E2A3B]">admin@alyshopoficial.com</strong> y
            una copia de respaldo a{" "}
            <strong className="text-[#2E2A3B]">{email}</strong>. Te
            responderemos pronto.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setCreatedTicketId(null)}
            className="px-5 py-2.5 rounded-xl bg-[#FAF5FB] hover:bg-[#FCE4EF]/60 border border-[#F0E8F2] text-xs sm:text-sm font-bold text-[#6D4BB8] cursor-pointer"
          >
            Enviar otra solicitud
          </button>
          <a
            href={`https://wa.me/573213052913?text=${encodeURIComponent(
              `Hola alyshop, acabo de enviar el radicado ${createdTicketId} desde la web.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs sm:text-sm font-bold shadow-xs"
          >
            <WhatsAppIcon className="w-4 h-4 text-white shrink-0" />
            <span>Escribir por WhatsApp</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-8 space-y-5"
    >
      {/* Campo trampa oculto contra bots */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="support_website">Sitio web</label>
        <input
          id="support_website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="flex items-center gap-2.5 pb-3 border-b border-[#F5EDF7]">
        <div className="w-9 h-9 rounded-xl bg-[#FCE4EF] text-[#6D4BB8] flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#2E2A3B]">
            Radicar solicitud, queja o reclamo
          </h2>
          <p className="text-xs text-[#7A7590]">
            Llega directo a nuestro equipo en admin@alyshopoficial.com
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="support_type" className="text-xs font-semibold text-[#2E2A3B]">
            Tipo de solicitud *
          </label>
          <select
            id="support_type"
            value={type}
            onChange={(e) => setType(e.target.value as SupportTicketInput["type"])}
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8] font-medium text-[#2E2A3B]"
          >
            {TICKET_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="support_name" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-[#F472A8]" />
            <span>Nombre completo *</span>
          </label>
          <input
            id="support_name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tu nombre completo"
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="support_email" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[#F472A8]" />
            <span>Correo electrónico *</span>
          </label>
          <input
            id="support_email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu-correo@gmail.com"
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="support_phone" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#F472A8]" />
            <span>Celular / WhatsApp *</span>
          </label>
          <input
            id="support_phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="3001234567"
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="support_order" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-[#F472A8]" />
            <span>Código de pedido (opcional)</span>
          </label>
          <input
            id="support_order"
            type="text"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            placeholder="Ej: ALY-0015"
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
          />
          {recentOrders.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {recentOrders.slice(0, 4).map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setOrderCode(ord.code)}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-[#FCE4EF]/70 hover:bg-[#FCE4EF] text-[#6D4BB8] font-bold cursor-pointer"
                >
                  {ord.code}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="support_subject" className="text-xs font-semibold text-[#2E2A3B]">
            Asunto *
          </label>
          <input
            id="support_subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Resumen breve de tu solicitud, queja o consulta"
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
          />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="support_message" className="text-xs font-semibold text-[#2E2A3B]">
            Detalle del mensaje *
          </label>
          <textarea
            id="support_message"
            rows={5}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Cuéntanos exactamente qué ocurrió o en qué te podemos ayudar..."
            className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8] resize-y"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={sending}
        className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#31104C] hover:bg-[#46186C] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-70 cursor-pointer"
      >
        {sending ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Enviando solicitud...</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            <span>Enviar solicitud a alyshop</span>
          </>
        )}
      </button>
    </form>
  );
}
