import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, ShieldCheck } from "lucide-react";

export function PromoBannerCard() {
  return (
    <div className="relative w-full rounded-2xl overflow-hidden p-5 bg-gradient-to-br from-[#31104C] via-[#4D247A] to-[#6D4BB8] text-white shadow-sm space-y-3.5 group">
      {/* Decorative aura */}
      <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#F472A8]/25 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-8 -left-8 w-24 h-24 rounded-full bg-[#E6C068]/20 blur-xl pointer-events-none" />

      <div className="relative flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-sm border border-white/20 shrink-0 group-hover:scale-105 transition-transform">
          <Image
            src="/icons/alyshop-logo.png"
            alt="alyshop Colombia"
            width={48}
            height={48}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#E6C068]">
            <BadgeCheck className="w-3 h-3" />
            <span>Tienda Verificada</span>
          </div>
          <h4 className="text-sm font-extrabold leading-tight truncate">
            Compra Protegida 30 días
          </h4>
        </div>
      </div>

      <p className="relative text-[11px] text-white/85 leading-relaxed">
        Papelería kawaii, cosméticos, perfumes y regalos con envío gratis desde{" "}
        <strong className="text-[#E6C068]">$90.000 COP</strong> a toda Colombia.
      </p>

      <div className="relative flex items-center justify-between pt-1">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F8B4D2]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Pago contra entrega / Nequi</span>
        </span>
        <Link
          href="/devoluciones"
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E6C068] hover:text-white transition-colors"
        >
          <span>Garantía</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
