"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Zap, Clock, ArrowRight } from "lucide-react";
import { FlashDealsConfig, Product } from "@/types";
import { ProductCard } from "./ProductCard";
import { ResponsiveProductGrid } from "./ResponsiveProductGrid";

interface FlashDealsSectionProps {
  config: FlashDealsConfig;
  products: Product[];
}

function getCountdownParts(targetMs: number, nowMs: number) {
  const diff = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hours = Math.floor(diff / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;
  return {
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
    ended: diff === 0,
  };
}

export function FlashDealsSection({ config, products }: FlashDealsSectionProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const targetMs = useMemo(() => {
    if (config.ends_at) {
      const explicit = new Date(config.ends_at).getTime();
      if (!Number.isNaN(explicit) && explicit > nowMs) {
        return explicit;
      }
    }
    const cycleMs = Math.max(1, config.rolling_hours || 12) * 3600 * 1000;
    return Math.ceil((nowMs + 1000) / cycleMs) * cycleMs;
  }, [config.ends_at, config.rolling_hours, nowMs]);

  const countdown = getCountdownParts(targetMs, nowMs);

  if (!config.enabled || products.length === 0) return null;

  return (
    <section className="rounded-3xl bg-gradient-to-br from-[#31104C] via-[#45166B] to-[#260B3E] p-4 sm:p-6 text-white shadow-sm border border-[#5B2B82]/50 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E6C068] text-[#2E2A3B] text-[11px] font-black uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5 fill-[#2E2A3B]" />
            <span>Tiempo Limitado</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
            <span>{config.title || "Ofertas Relámpago"}</span>
          </h2>
          {config.subtitle && (
            <p className="text-xs text-[#E9D8FD]">{config.subtitle}</p>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-xs px-3 py-2 rounded-2xl border border-white/15">
            <Clock className="w-4 h-4 text-[#E6C068]" />
            <span className="text-[11px] font-semibold text-[#E9D8FD]">Termina en</span>
            <div className="flex items-center gap-1 font-mono font-extrabold text-xs sm:text-sm">
              <span className="px-1.5 py-0.5 rounded-md bg-white text-[#31104C]">
                {countdown.hours}
              </span>
              <span>:</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white text-[#31104C]">
                {countdown.minutes}
              </span>
              <span>:</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white text-[#31104C]">
                {countdown.seconds}
              </span>
            </div>
          </div>

          <Link
            href="/categoria/todos"
            className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#E6C068] hover:text-white transition-colors"
          >
            <span>Ver todas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <ResponsiveProductGrid
        webGridClassName="grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4"
        className="text-[#2E2A3B]"
      >
        {products.slice(0, 8).map((prod) => (
          <div key={prod.id} className="h-full">
            <ProductCard product={prod} />
          </div>
        ))}
      </ResponsiveProductGrid>
    </section>
  );
}
