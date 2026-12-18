import Image from "next/image";
import Link from "next/link";
import { Sparkles, Gift } from "lucide-react";

export function ChristmasWelcomeStrip() {
  return (
    <section
      aria-label="Decoración navideña alyshop"
      className="relative overflow-hidden rounded-3xl border border-[#EFE2F5] bg-gradient-to-r from-[#EEEAFB] via-[#FCE4EF]/80 to-[#FFF6EE] px-4 py-3.5 sm:px-6 sm:py-4 shadow-2xs"
    >
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Cute Nano Banana Christmas Figurines Trio */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 relative animate-aly-float">
            <Image
              src="/christmas/santa.png"
              alt="Papá Noel kawaii alyshop"
              fill
              sizes="56px"
              className="object-contain drop-shadow-xs"
            />
          </div>
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 relative animate-aly-float"
            style={{ animationDelay: "0.7s" }}
          >
            <Image
              src="/christmas/reindeer.png"
              alt="Renito navideño kawaii alyshop"
              fill
              sizes="56px"
              className="object-contain drop-shadow-xs"
            />
          </div>
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 relative animate-aly-float"
            style={{ animationDelay: "1.4s" }}
          >
            <Image
              src="/christmas/snowman.png"
              alt="Muñeco de nieve kawaii alyshop"
              fill
              sizes="56px"
              className="object-contain drop-shadow-xs"
            />
          </div>
        </div>

        {/* Warm Alyshop Message */}
        <div className="text-center sm:text-left flex-1 min-w-0 space-y-0.5">
          <p className="text-xs sm:text-sm font-extrabold text-[#6D4BB8] flex items-center justify-center sm:justify-start gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#F472A8] shrink-0" />
            <span>Temporada Navideña en alyshop</span>
          </p>
          <p className="text-[11px] sm:text-xs text-[#59536E] leading-snug">
            Regalos kawaii, papelería, maquillaje y perfumes listos para sorprender esta Navidad en toda Colombia.
          </p>
        </div>

        {/* Subtle Gift CTA */}
        <Link
          href="/categoria/todos"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/90 hover:bg-white text-[#6D4BB8] border border-[#E6DCEB] text-xs font-extrabold shadow-2xs transition-transform active:scale-95 shrink-0"
        >
          <Gift className="w-3.5 h-3.5 text-[#F472A8]" />
          <span>Ver regalos</span>
        </Link>
      </div>
    </section>
  );
}
