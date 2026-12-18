"use client";

import { useState } from "react";
import {
  ShoppingCart,
  Send,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Check,
} from "lucide-react";
import { AbandonedCartRecord } from "@/types";
import {
  markAbandonedCartRecoveredAction,
  sendPendingAbandonedRemindersAction,
  sendSingleCartReminderAction,
} from "@/app/actions/abandoned-carts";
import { formatCOP } from "@/lib/utils";

interface AbandonedCartsAdminViewProps {
  initialCarts: AbandonedCartRecord[];
  migrationError?: string;
}

export function AbandonedCartsAdminView({
  initialCarts,
  migrationError,
}: AbandonedCartsAdminViewProps) {
  const [carts, setCarts] = useState<AbandonedCartRecord[]>(initialCarts);
  const [batchLoading, setBatchLoading] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  const pendingCount = carts.filter((c) => !c.recovered && c.items.length > 0).length;

  const handleBatchSend = async () => {
    setBatchLoading(true);
    setFeedback(null);
    const res = await sendPendingAbandonedRemindersAction();
    if (res.error) {
      setFeedback({ type: "error", text: res.error });
    } else {
      setFeedback({
        type: "ok",
        text: `Procesados: ${res.processed} carritos · Correos enviados: ${res.emailsSent} · Push enviados: ${res.pushesSent}.`,
      });
    }
    setBatchLoading(false);
  };

  const handleSingleSend = async (cartId: string) => {
    setSendingId(cartId);
    setFeedback(null);
    const res = await sendSingleCartReminderAction(cartId);
    if (res.error) {
      setFeedback({ type: "error", text: res.error });
    } else {
      setCarts((prev) =>
        prev.map((c) =>
          c.id === cartId
            ? {
                ...c,
                reminder_count: c.reminder_count + 1,
                last_reminded_at: new Date().toISOString(),
              }
            : c
        )
      );
      setFeedback({
        type: "ok",
        text: `Recordatorio enviado (Correos: ${res.emailsSent}, Push: ${res.pushesSent}).`,
      });
    }
    setSendingId(null);
  };

  const handleMarkRecovered = async (cartId: string) => {
    const res = await markAbandonedCartRecoveredAction(cartId);
    if (res.success) {
      setCarts((prev) =>
        prev.map((c) => (c.id === cartId ? { ...c, recovered: true } : c))
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#2E2A3B] tracking-tight">
            Carritos Abandonados ({pendingCount} pendientes)
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590]">
            Clientes con sesión de Google que dejaron artículos en el carrito. El sistema envía recordatorios automáticos diarios por correo y notificación push (y puedes dispararlos manualmente aquí).
          </p>
        </div>

        <button
          type="button"
          disabled={batchLoading || pendingCount === 0}
          onClick={handleBatchSend}
          className="px-5 py-3 rounded-2xl bg-[#6D4BB8] hover:bg-[#5B3CA1] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shrink-0"
        >
          {batchLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span>Enviar recordatorios pendientes</span>
        </button>
      </div>

      {migrationError && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Ejecuta la migración <code>supabase/migration_add_growth_features.sql</code> en Supabase SQL Editor para activar el registro de carritos abandonados.
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {carts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#F0E8F2] p-10 text-center space-y-2">
          <ShoppingCart className="w-8 h-8 text-[#6D4BB8] mx-auto opacity-60" />
          <p className="text-sm font-bold text-[#2E2A3B]">
            Sin carritos abandonados registrados todavía
          </p>
          <p className="text-xs text-[#7A7590]">
            Aparecerán aquí automáticamente cuando un cliente con sesión de Google agregue productos y salga sin finalizar el pedido.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {carts.map((cart) => (
            <div
              key={cart.id}
              className="bg-white rounded-3xl border border-[#F0E8F2] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#2E2A3B]">
                    {cart.customer_name || "Cliente"}
                  </span>
                  <span className="text-xs text-[#6D4BB8] font-medium">
                    {cart.customer_email}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      cart.recovered
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {cart.recovered ? "Recuperado / Cerrado" : "Pendiente"}
                  </span>
                </div>

                <div className="text-xs text-[#7A7590] flex flex-wrap items-center gap-3">
                  <span className="font-bold text-[#2E2A3B]">
                    Subtotal: {formatCOP(cart.subtotal)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Actualizado: {new Date(cart.updated_at).toLocaleString("es-CO")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    Recordatorios: {cart.reminder_count}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {cart.items.map((it, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FAF5FB] border border-[#F0E8F2] text-[#2E2A3B]"
                    >
                      {it.name} ×{it.quantity}
                    </span>
                  ))}
                </div>
              </div>

              {!cart.recovered && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={sendingId === cart.id}
                    onClick={() => handleSingleSend(cart.id)}
                    className="px-4 py-2 rounded-xl bg-[#31104C] hover:bg-[#46186C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {sendingId === cart.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Recordar ahora</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkRecovered(cart.id)}
                    className="px-3 py-2 rounded-xl bg-[#FAF5FB] hover:bg-emerald-50 border border-[#F0E8F2] text-xs font-bold text-[#2E2A3B] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Cerrar</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
