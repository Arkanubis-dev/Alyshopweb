"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone } from "lucide-react";
import { BannerSlide } from "@/types";

interface HeroCarouselProps {
  slides: BannerSlide[];
}

export function HeroCarousel({ slides }: HeroCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  }, [slides.length]);

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
  }, [slides.length]);

  const safeIndex = currentIndex < slides.length ? currentIndex : 0;
  const currentSlide = slides[safeIndex];
  const slideDurationMs = currentSlide?.duration_ms || 6000;

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = setTimeout(nextSlide, slideDurationMs);
    return () => clearTimeout(timer);
  }, [isPaused, nextSlide, slides.length, safeIndex, slideDurationMs]);

  if (!slides || slides.length === 0) return null;

  const hasText = Boolean(currentSlide.title?.trim() || currentSlide.subtitle?.trim());
  const ctaText = currentSlide.cta_text?.trim() || "";
  const isLongCtaNotice = ctaText.length > 32;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    setIsPaused(false);

    if (startX === null || endX === null || slides.length <= 1) return;
    const delta = endX - startX;
    if (Math.abs(delta) > 45) {
      if (delta < 0) nextSlide();
      else prevSlide();
    }
  };

  return (
    <section
      aria-label="Anuncios y promociones destacadas"
      className="w-full space-y-2.5 select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative w-full rounded-3xl overflow-hidden shadow-sm border border-[#EADDF2] bg-white">
        {hasText ? (
          <div
            className={`relative w-full bg-gradient-to-br ${currentSlide.bg_gradient} transition-colors duration-700 overflow-hidden`}
          >
            {/* Subtle decorative glow accents */}
            <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#F472A8]/15 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-12 w-56 h-56 rounded-full bg-[#6D4BB8]/12 blur-3xl pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-7 items-center p-4 sm:p-6 md:p-8 lg:p-9">
              {/* Image Panel: visible on BOTH mobile (top) & desktop (right), blended with ambient color backdrop (zero white frame) */}
              {currentSlide.image_url && (
                <div className="md:order-2 md:col-span-5 w-full">
                  <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] md:aspect-[4/3] lg:h-[300px] lg:aspect-auto rounded-2xl overflow-hidden shadow-sm group">
                    {/* Blurred ambient backdrop using the banner's own colors so vertical/square images blend naturally */}
                    <Image
                      src={currentSlide.image_url}
                      alt=""
                      aria-hidden="true"
                      fill
                      unoptimized={currentSlide.image_url.startsWith("data:")}
                      className="object-cover scale-125 blur-2xl opacity-85 pointer-events-none select-none"
                      sizes="(max-width: 768px) 100vw, 420px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-white/5 pointer-events-none" />
                    <Image
                      src={currentSlide.image_url}
                      alt={currentSlide.title || "Anuncio destacado alyshop Colombia"}
                      fill
                      priority
                      unoptimized={currentSlide.image_url.startsWith("data:")}
                      className="relative z-10 object-contain group-hover:scale-[1.03] transition-transform duration-500 [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
                      sizes="(max-width: 768px) 100vw, 420px"
                    />
                  </div>
                </div>
              )}

              {/* Copy Panel: modern bold editorial typography with non-overlapping notice/CTA */}
              <div
                className={`md:order-1 ${
                  currentSlide.image_url ? "md:col-span-7" : "md:col-span-12"
                } flex flex-col justify-center space-y-3 text-left`}
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 backdrop-blur-xs w-fit text-[11px] sm:text-xs font-bold text-[#6D4BB8] shadow-2xs border border-[#EADDF2]">
                  <Megaphone className="w-3.5 h-3.5 text-[#F472A8] shrink-0" />
                  <span>{currentSlide.badge_text || "Anuncio alyshop • Envíos Colombia"}</span>
                </div>

                {currentSlide.title && (
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-[#2E2A3B] tracking-tight leading-snug">
                    {currentSlide.title}
                    {currentSlide.highlight_text && (
                      <span className="block text-[#F472A8] mt-0.5">
                        {currentSlide.highlight_text}
                      </span>
                    )}
                  </h2>
                )}

                {currentSlide.subtitle && (
                  <p className="text-xs sm:text-sm md:text-[15px] text-[#5E5874] max-w-xl font-medium leading-relaxed">
                    {currentSlide.subtitle}
                  </p>
                )}

                {ctaText && (
                  <div className="pt-1">
                    {isLongCtaNotice ? (
                      <Link
                        href={currentSlide.link || "/#productos-destacados"}
                        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/90 hover:bg-white border border-[#F4C4DA] text-xs sm:text-[13px] font-bold text-[#6D4BB8] shadow-2xs leading-snug transition-all hover:border-[#F472A8] max-w-xl"
                      >
                        <span className="flex-1">{ctaText}</span>
                        <ArrowRight className="w-4 h-4 text-[#F472A8] shrink-0" />
                      </Link>
                    ) : (
                      <Link
                        href={currentSlide.link || "/#productos-destacados"}
                        className="inline-flex items-center justify-center gap-2 px-5 sm:px-7 py-2.5 sm:py-3 bg-gradient-to-r from-[#6D4BB8] to-[#F472A8] hover:brightness-105 text-white text-xs sm:text-sm font-extrabold rounded-full shadow-sm hover:shadow-md transition-all duration-200 active:scale-95 cursor-pointer"
                      >
                        <span>{ctaText}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Pure Image Banner: preserve full graphic cleanly blended into ambient backdrop */
          <Link
            href={currentSlide.link || "/#productos-destacados"}
            className={`relative block w-full aspect-[16/9] sm:aspect-[21/9] overflow-hidden bg-gradient-to-r ${currentSlide.bg_gradient} group`}
          >
            {currentSlide.image_url && (
              <>
                <Image
                  src={currentSlide.image_url}
                  alt=""
                  aria-hidden="true"
                  fill
                  unoptimized={currentSlide.image_url.startsWith("data:")}
                  className="object-cover scale-125 blur-2xl opacity-85 pointer-events-none select-none"
                  sizes="(max-width: 1024px) 100vw, 1200px"
                />
                <Image
                  src={currentSlide.image_url}
                  alt={
                    currentSlide.title ||
                    "Promociones de papelería kawaii, cosméticos, perfumes y regalos en alyshop Colombia"
                  }
                  fill
                  priority
                  unoptimized={currentSlide.image_url.startsWith("data:")}
                  className="relative z-10 object-contain group-hover:scale-[1.02] transition-transform duration-500"
                  sizes="(max-width: 1024px) 100vw, 1200px"
                />
              </>
            )}
          </Link>
        )}
      </div>

      {/* Dedicated clean controls bar BELOW banner (zero overlap on text or image) */}
      {slides.length > 1 && (
        <div className="flex items-center justify-between px-2">
          <span className="text-[11px] font-bold text-[#7A7590]">
            Anuncio {safeIndex + 1} de {slides.length}
          </span>

          {/* Progress Dots */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-[#F0E8F2] shadow-2xs">
            {slides.map((slide, idx) => (
              <button
                key={slide.id || idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Ver anuncio ${idx + 1}`}
                className={`transition-all duration-200 rounded-full cursor-pointer ${
                  idx === safeIndex
                    ? "w-6 h-2 bg-gradient-to-r from-[#6D4BB8] to-[#F472A8]"
                    : "w-2 h-2 bg-[#D6CBE6] hover:bg-[#6D4BB8]"
                }`}
              />
            ))}
          </div>

          {/* Previous / Next Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Anuncio anterior"
              className="w-8 h-8 rounded-full bg-white hover:bg-[#EEEAFB] text-[#2E2A3B] hover:text-[#6D4BB8] border border-[#F0E8F2] shadow-2xs flex items-center justify-center transition-all active:scale-90 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Siguiente anuncio"
              className="w-8 h-8 rounded-full bg-white hover:bg-[#EEEAFB] text-[#2E2A3B] hover:text-[#6D4BB8] border border-[#F0E8F2] shadow-2xs flex items-center justify-center transition-all active:scale-90 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
