"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Gift,
  Loader2,
  Mail,
  Phone,
  Send,
  Smartphone,
  Sparkles,
  TicketPercent,
  User,
} from "lucide-react";
import { registerBetaTesterAction } from "@/app/actions/beta-testers";

export function BetaTesterSignupView() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [deviceNote, setDeviceNote] = useState("");
  const [website, setWebsite] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      const res = await registerBetaTesterAction({
        name,
        email,
        phone,
        deviceNote,
        website,
      });

      if (!res.success) {
        setErrorMsg(res.error || "No pudimos completar tu inscripción.");
        return;
      }

      setAlreadyRegistered(Boolean(res.alreadyRegistered));
      setSubmittedEmail(email.trim().toLowerCase());
    } catch {
      setErrorMsg("Error de conexión. Intenta nuevamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedEmail) {
    return (
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-sm p-6 sm:p-10 text-center space-y-5 max-w-xl mx-auto">
        <div className="w-16 h-16 rounded-full bg-[#DDF3EC] text-[#1D8F61] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-[#2E2A3B]">
            {alreadyRegistered
              ? "¡Tu correo ya estaba inscrito!"
              : "¡Ya eres parte de la Beta de Alyshop!"}
          </h2>
          <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
            Registramos tu correo{" "}
            <strong className="text-[#6D4BB8]">{submittedEmail}</strong>. Muy
            pronto te enviaremos por correo electrónico el{" "}
            <strong>enlace oficial de descarga en Google Play</strong> para
            instalar la app como Beta Tester y empezar a ganar cupones y
            recompensas exclusivas dentro de alyshop.
          </p>
        </div>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#6D4BB8] to-[#F472A8] text-white text-xs sm:text-sm font-bold shadow-xs hover:brightness-105 transition-all"
          >
            Seguir comprando en la tienda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Benefits Card */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-gradient-to-br from-[#31104C] via-[#4E237C] to-[#6D4BB8] rounded-3xl p-6 text-white space-y-4 shadow-sm">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold text-[#E6C068]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Recompensas para los primeros testers</span>
          </div>
          <h2 className="text-xl font-extrabold leading-snug">
            ¿Qué ganas por descargar la App Beta?
          </h2>

          <ul className="space-y-3 text-xs sm:text-sm text-white/90">
            <li className="flex items-start gap-2.5">
              <TicketPercent className="w-4 h-4 text-[#E6C068] shrink-0 mt-0.5" />
              <span>
                <strong>Cupones exclusivos</strong> de descuento para usar en tus
                pedidos dentro de alyshop.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Gift className="w-4 h-4 text-[#F8B4D2] shrink-0 mt-0.5" />
              <span>
                <strong>Sorpresas y recompensas VIP</strong> por ser de los
                primeros en probar las nuevas funciones en Android.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-[#E6C068] shrink-0 mt-0.5" />
              <span>
                Acceso anticipado a ofertas relámpago y avisos directos antes que
                el resto.
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Signup Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 sm:p-8 space-y-5"
      >
        <div>
          <h2 className="text-xl font-extrabold text-[#2E2A3B]">
            Inscribe tu correo para recibir el enlace
          </h2>
          <p className="text-xs sm:text-sm text-[#7A7590] mt-1">
            Importante: usa tu correo de <strong>Google (Gmail)</strong> con el
            que descargas apps en Google Play Store.
          </p>
        </div>

        {/* Honeypot */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          className="hidden"
          aria-hidden="true"
        />

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2E2A3B] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#6D4BB8]" />
              <span>Tu nombre *</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Laura Martínez"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-sm text-[#2E2A3B] focus:outline-none focus:border-[#6D4BB8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2E2A3B] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#F472A8]" />
              <span>Correo de Google Play (Gmail) *</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tucorreo@gmail.com"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-sm text-[#2E2A3B] focus:outline-none focus:border-[#6D4BB8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2E2A3B] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#25D366]" />
                <span>WhatsApp (opcional)</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="321 000 0000"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-sm text-[#2E2A3B] focus:outline-none focus:border-[#6D4BB8]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2E2A3B] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#6D4BB8]" />
                <span>Tu celular Android (opcional)</span>
              </label>
              <input
                type="text"
                value={deviceNote}
                onChange={(e) => setDeviceNote(e.target.value)}
                placeholder="Ej: Samsung, Xiaomi, Motorola..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-sm text-[#2E2A3B] focus:outline-none focus:border-[#6D4BB8]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#6D4BB8] to-[#F472A8] hover:brightness-105 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 disabled:opacity-70 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Registrando inscripción...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Quiero ser Beta Tester y ganar recompensas</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-[#7A7590] text-center">
          Al inscribirte enviaremos el enlace oficial de descarga de Google Play
          directamente a tu correo.
        </p>
      </form>
    </div>
  );
}
