"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Tag,
  CheckCircle2,
  X,
  Loader2,
  AlertCircle,
  Wallet,
  Truck,
} from "lucide-react";
import { validateCouponAction } from "@/app/actions/coupons";
import { redeemWalletCodeAction } from "@/app/actions/wallet";
import { useCartStore } from "@/store/useCartStore";
import { formatCOP } from "@/lib/utils";

interface CouponBoxProps {
  onWalletCredited?: (newBalance: number, creditedAmount: number) => void;
}

export function CouponBox({ onWalletCredited }: CouponBoxProps) {
  const getSubtotal = useCartStore((state) => state.getSubtotal);
  const appliedCoupon = useCartStore((state) => state.appliedCoupon);
  const applyCoupon = useCartStore((state) => state.applyCoupon);
  const clearCoupon = useCartStore((state) => state.clearCoupon);
  const getDiscountAmount = useCartStore((state) => state.getDiscountAmount);

  const [codeInput, setCodeInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [redeemingWallet, setRedeemingWallet] = useState(false);
  const [pendingWalletCode, setPendingWalletCode] = useState<{
    code: string;
    amount: number;
  } | null>(null);
  const [walletOkMsg, setWalletOkMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setLoading(true);
    setError(null);
    setPendingWalletCode(null);
    setWalletOkMsg(null);

    const res = await validateCouponAction(codeInput, subtotal);
    if (res.valid && res.coupon) {
      applyCoupon(res.coupon);
      setCodeInput("");
    } else if (res.isWalletCoupon && res.coupon && res.walletAmount) {
      setPendingWalletCode({
        code: res.coupon.code,
        amount: res.walletAmount,
      });
    } else {
      setError(res.error || "Cupón inválido");
    }
    setLoading(false);
  };

  const handleRedeemPendingWallet = async () => {
    if (!pendingWalletCode) return;
    setRedeemingWallet(true);
    setError(null);

    const res = await redeemWalletCodeAction(pendingWalletCode.code);
    if (res.success && res.newBalance !== undefined) {
      const credited = res.amountCredited || pendingWalletCode.amount;
      setWalletOkMsg(
        `¡Acreditamos ${formatCOP(credited)} a tu Monedero Virtual! Saldo actual: ${formatCOP(res.newBalance)}.`
      );
      setPendingWalletCode(null);
      setCodeInput("");
      onWalletCredited?.(res.newBalance, credited);
    } else {
      setError(res.error || "No se pudo redimir en el Monedero Virtual.");
    }
    setRedeemingWallet(false);
  };

  if (appliedCoupon) {
    const isFreeShip = appliedCoupon.discount_type === "free_shipping";
    return (
      <div className="p-3 rounded-2xl bg-[#F3E8FF]/60 border border-[#D8B4FE] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isFreeShip ? (
              <Truck className="w-4 h-4 text-[#059669] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#6D4BB8] shrink-0" />
            )}
            <span className="text-xs font-extrabold text-[#6D4BB8] truncate">
              Cupón {appliedCoupon.code} aplicado
            </span>
          </div>
          <button
            type="button"
            onClick={clearCoupon}
            aria-label="Quitar cupón"
            className="text-[#7A7590] hover:text-red-500 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-[11px] text-[#2E2A3B]">
          {isFreeShip ? (
            <strong className="text-[#059669]">
              Beneficio: Envío GRATIS en este pedido 🎉
            </strong>
          ) : discountAmount > 0 ? (
            <>
              Descuento aplicado:{" "}
              <strong className="text-[#059669]">
                -{formatCOP(discountAmount)}
              </strong>
            </>
          ) : (
            <span className="text-amber-700">
              Agrega al menos {formatCOP(appliedCoupon.min_order_amount)} para activar el descuento.
            </span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="text-[11px] font-bold text-[#6D4BB8] uppercase tracking-wider block">
        Redimir cupón o código de descuento
      </label>
      <form onSubmit={handleApply} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Tag className="w-3.5 h-3.5 text-[#7A7590] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              if (error) setError(null);
              if (pendingWalletCode) setPendingWalletCode(null);
            }}
            placeholder="Ingresa tu cupón o código"
            className="w-full pl-8 pr-3 py-2.5 text-xs rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#6D4BB8] uppercase font-semibold"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !codeInput.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#6D4BB8] hover:bg-[#5B3CA1] text-white text-xs font-bold shrink-0 disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Redimir"}
        </button>
      </form>

      {pendingWalletCode && (
        <div className="p-3 rounded-2xl bg-[#EEEAFB] border border-[#D4C3F5] space-y-2 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-[#6D4BB8]">
            <Wallet className="w-4 h-4 shrink-0" />
            <span>
              ¡Código válido para Monedero Virtual (+
              {formatCOP(pendingWalletCode.amount)})!
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={redeemingWallet}
              onClick={handleRedeemPendingWallet}
              className="px-3.5 py-2 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {redeemingWallet && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>Acreditar a mi Monedero ahora</span>
            </button>
            <Link
              href="/mi-cuenta"
              className="text-[11px] font-bold text-[#6D4BB8] hover:underline"
            >
              Ir a Mi Cuenta →
            </Link>
          </div>
        </div>
      )}

      {walletOkMsg && (
        <p className="text-[11px] text-[#065F46] bg-emerald-50 border border-emerald-200 rounded-xl p-2 font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{walletOkMsg}</span>
        </p>
      )}

      {error && (
        <p className="text-[11px] text-red-600 font-medium flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
