"use client";

import { Truck, CheckCircle2 } from "lucide-react";
import { FREE_SHIPPING_THRESHOLD, getFreeShippingProgress } from "@/lib/promotions";
import { formatCOP } from "@/lib/utils";

interface FreeShippingBarProps {
  amount: number;
  compact?: boolean;
}

export function FreeShippingBar({ amount, compact = false }: FreeShippingBarProps) {
  const { remaining, percent, qualified } = getFreeShippingProgress(
    amount,
    FREE_SHIPPING_THRESHOLD
  );

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        compact ? "p-2.5 space-y-1.5" : "p-3.5 space-y-2"
      } ${
        qualified
          ? "bg-[#ECFDF5] border-[#A7F3D0]"
          : "bg-[#FFF7FA] border-[#F8D0E2]"
      }`}
    >
      <div className="flex items-center gap-2">
        <div
          className={`rounded-lg flex items-center justify-center shrink-0 ${
            compact ? "w-6 h-6" : "w-7 h-7"
          } ${
            qualified
              ? "bg-[#10B981] text-white"
              : "bg-[#FCE4EF] text-[#6D4BB8]"
          }`}
        >
          {qualified ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Truck className="w-3.5 h-3.5" />
          )}
        </div>

        <p
          className={`${
            compact ? "text-[11px]" : "text-xs"
          } font-semibold leading-snug ${
            qualified ? "text-[#065F46]" : "text-[#2E2A3B]"
          }`}
        >
          {qualified ? (
            <>¡Superaste {formatCOP(FREE_SHIPPING_THRESHOLD)} y tienes ENVÍO GRATIS!</>
          ) : (
            <>
              Te faltan{" "}
              <strong className="text-[#D94883] font-extrabold">
                {formatCOP(remaining)}
              </strong>{" "}
              para <strong>envío gratis</strong>{" "}
              <span className="text-[#7A7590] font-normal">
                (máx. {formatCOP(FREE_SHIPPING_THRESHOLD)})
              </span>
            </>
          )}
        </p>
      </div>

      {/* Progress Track */}
      <div className="w-full h-2 rounded-full bg-white/90 border border-[#F0E8F2] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            qualified
              ? "bg-[#10B981]"
              : "bg-gradient-to-r from-[#F472A8] to-[#6D4BB8]"
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
