"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Wallet,
  X,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Tag,
  ArrowRight,
  Truck,
} from "lucide-react";
import {
  getMyWalletAction,
  redeemStoreCodeAction,
} from "@/app/actions/wallet";
import { UserWalletState } from "@/types";
import { formatCOP } from "@/lib/utils";
import { useCartStore } from "@/store/useCartStore";
import { GoogleLoginButton } from "./GoogleLoginButton";

interface WalletQuickModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBalanceUpdated?: (balance: number) => void;
}

export function WalletQuickModal({
  isOpen,
  onClose,
  onBalanceUpdated,
}: WalletQuickModalProps) {
  if (!isOpen) return null;
  return (
    <WalletQuickModalInner
      onClose={onClose}
      onBalanceUpdated={onBalanceUpdated}
    />
  );
}

function WalletQuickModalInner({
  onClose,
  onBalanceUpdated,
}: Omit<WalletQuickModalProps, "isOpen">) {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState<string | undefined>();
  const [wallet, setWallet] = useState<UserWalletState>({
    balance: 0,
    transactions: [],
  });
  const [codeInput, setCodeInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const appliedCoupon = useCartStore((s) => s.appliedCoupon);
  const applyCoupon = useCartStore((s) => s.applyCoupon);

  useEffect(() => {
    let active = true;
    getMyWalletAction().then((res) => {
      if (!active) return;
      setAuthenticated(res.authenticated);
      setEmail(res.email);
      setWallet(res.wallet);
      onBalanceUpdated?.(res.wallet.balance);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [onBalanceUpdated]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    const res = await redeemStoreCodeAction(codeInput);
    if (res.success && res.kind === "wallet") {
      const refreshed = await getMyWalletAction();
      if (refreshed.authenticated) {
        setWallet(refreshed.wallet);
        onBalanceUpdated?.(refreshed.wallet.balance);
      }
      setCodeInput("");
      setFeedback({
        type: "ok",
        text: `¡Listo! Sumamos ${formatCOP(res.amountCredited || 0)} a tu Billetera Virtual.`,
      });
    } else if (res.success && res.kind === "cart_coupon" && res.coupon) {
      applyCoupon(res.coupon);
      setCodeInput("");
      const desc =
        res.coupon.discount_type === "free_shipping"
          ? "Envío GRATIS"
          : res.coupon.discount_type === "percent"
            ? `${res.coupon.discount_value}% de descuento`
            : `${formatCOP(res.coupon.discount_value)} de descuento`;
      setFeedback({
        type: "ok",
        text: `¡Cupón ${res.coupon.code} (${desc}) activado para tu compra! Al finalizar pedido se descontará automáticamente.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "No pudimos redimir este código.",
      });
    }
    setSubmitting(false);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-[#F0E8F2] overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="bg-gradient-to-r from-[#6D4BB8] to-[#5837A3] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-[#F472A8]" />
            </div>
            <div>
              <h2 className="font-extrabold text-base leading-tight">
                Billetera Virtual y Cupones
              </h2>
              <p className="text-[11px] text-white/80 truncate max-w-[230px]">
                {authenticated ? email : "Inicia sesión para redimir códigos"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar billetera"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-10 flex flex-col items-center gap-2 text-[#7A7590] text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#6D4BB8]" />
              <span>Consultando tu billetera...</span>
            </div>
          ) : !authenticated ? (
            <div className="space-y-4 text-center py-2">
              <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
                Inicia sesión con tu cuenta de Google para ver el saldo de tu <strong>Billetera Virtual</strong> y redimir los códigos que te enviamos por correo.
              </p>
              <GoogleLoginButton
                nextPath="/mi-cuenta"
                label="Iniciar sesión con Google"
              />
            </div>
          ) : (
            <>
              {/* Saldo */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FAF5FB] to-[#FFF5FA] border border-[#E6DCEB] flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D4BB8] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#F472A8]" />
                    Saldo disponible
                  </span>
                  <p className="text-2xl font-black text-[#2E2A3B] mt-0.5">
                    {formatCOP(wallet.balance)}
                  </p>
                </div>
                <Link
                  href="/mi-cuenta"
                  onClick={onClose}
                  className="text-xs font-bold text-[#6D4BB8] hover:underline"
                >
                  Ver historial →
                </Link>
              </div>

              {/* Cupón activo en carrito */}
              {appliedCoupon && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs flex items-center gap-2 text-emerald-900">
                  {appliedCoupon.discount_type === "free_shipping" ? (
                    <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <Tag className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                  <span>
                    Cupón activo para tu compra:{" "}
                    <strong>{appliedCoupon.code}</strong>
                  </span>
                </div>
              )}

              {/* Formulario de redención */}
              <form onSubmit={handleRedeem} className="space-y-2.5">
                <label className="text-xs font-extrabold text-[#2E2A3B] block">
                  Redimir cupón o código recibido por correo
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value.toUpperCase());
                      if (feedback) setFeedback(null);
                    }}
                    placeholder="Ej: ALY-WAL-... o ALY-ENV-..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#E6DCEB] text-xs sm:text-sm uppercase font-bold focus:outline-none focus:border-[#6D4BB8]"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !codeInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-extrabold disabled:opacity-60 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                  >
                    {submitting && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Redimir</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#7A7590]">
                  Funciona para bonos de billetera virtual, envío gratis o descuentos.
                </p>
              </form>

              {feedback && (
                <div
                  className={`p-3 rounded-2xl text-xs font-bold flex items-start gap-2 border ${
                    feedback.type === "ok"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-700"
                  }`}
                >
                  {feedback.type === "ok" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {wallet.transactions.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#F0E8F2]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7A7590]">
                    Últimos movimientos
                  </span>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {wallet.transactions.slice(0, 3).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between text-xs py-1"
                      >
                        <span className="text-[#2E2A3B] truncate">
                          {tx.description}
                        </span>
                        <span
                          className={`font-extrabold shrink-0 ${
                            tx.type === "debit_order"
                              ? "text-rose-600"
                              : "text-emerald-700"
                          }`}
                        >
                          {tx.type === "debit_order" ? "-" : "+"}
                          {formatCOP(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <Link
                  href="/carrito"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#E6DCEB] text-center text-xs font-bold text-[#6D4BB8] hover:bg-[#EEEAFB]"
                >
                  Ver carrito
                </Link>
                <Link
                  href="/checkout"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl bg-[#F472A8] hover:bg-[#E35E96] text-white text-center text-xs font-extrabold inline-flex items-center justify-center gap-1"
                >
                  <span>Usar en compra</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
