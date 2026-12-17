"use client";

import { useState } from "react";
import {
  Bell,
  Send,
  Smartphone,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Tag,
  Clock,
} from "lucide-react";
import {
  PushDashboardData,
  sendPromoNotificationAction,
} from "@/app/actions/notifications";
import { Product } from "@/types";
import { formatCOP } from "@/lib/utils";

interface NotificationsAdminViewProps {
  initialData: PushDashboardData;
  products: Product[];
}

export function NotificationsAdminView({
  initialData,
  products,
}: NotificationsAdminViewProps) {
  const [data, setData] = useState<PushDashboardData>(initialData);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [title, setTitle] = useState("🌸 ¡Nueva promoción en alyshop!");
  const [body, setBody] = useState(
    "Descubre nuestros artículos en oferta por tiempo limitado. ¡Toca aquí para verlos!"
  );
  const [targetUrl, setTargetUrl] = useState("/");
  const [imageUrl, setImageUrl] = useState("");

  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const promoProducts = products.filter(
    (p) => p.is_active && p.compare_price && p.compare_price > p.price
  );
  const otherProducts = products.filter(
    (p) => p.is_active && (!p.compare_price || p.compare_price <= p.price)
  );

  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId);
    if (!productId) return;

    const prod = products.find((p) => p.id === productId);
    if (!prod) return;

    const hasDiscount = Boolean(prod.compare_price && prod.compare_price > prod.price);
    const discountPct =
      hasDiscount && prod.compare_price
        ? Math.round(((prod.compare_price - prod.price) / prod.compare_price) * 100)
        : 0;

    setTitle(
      hasDiscount
        ? `🔥 ¡${discountPct}% OFF en ${prod.name}!`
        : `✨ Destacado hoy: ${prod.name}`
    );
    setBody(
      hasDiscount && prod.compare_price
        ? `Antes ${formatCOP(prod.compare_price)}, ahora llévalo por ${formatCOP(
            prod.price
          )}. ¡Pídelo antes que se agote!`
        : `Disponible por ${formatCOP(prod.price)} en alyshop. ¡Toca aquí para pedirlo!`
    );
    setTargetUrl(`/producto/${prod.slug}`);
    const primaryImg = prod.images?.[0]?.url;
    setImageUrl(
      primaryImg && primaryImg.startsWith("http") ? primaryImg : ""
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);

    const res = await sendPromoNotificationAction({
      title,
      body,
      targetUrl,
      imageUrl: imageUrl || undefined,
    });

    if (res.success) {
      setFeedback({
        type: "ok",
        text: `¡Notificación enviada! Llegó a ${res.sentCount || 0} celular(es)${
          res.failedCount ? ` (${res.failedCount} sin entrega)` : ""
        }.`,
      });
      setData((prev) => ({
        ...prev,
        campaigns: [
          {
            id: `local-${Date.now()}`,
            title,
            body,
            target_url: targetUrl,
            image_url: imageUrl || undefined,
            sent_count: res.sentCount || 0,
            failed_count: res.failedCount || 0,
            created_at: new Date().toISOString(),
          },
          ...prev.campaigns,
        ],
      }));
    } else {
      setFeedback({
        type: "error",
        text: res.error || "No se pudo enviar la notificación.",
      });
    }

    setSending(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-[#2E2A3B] tracking-tight flex items-center gap-2.5">
          <Bell className="w-6 h-6 text-[#F472A8]" />
          <span>Notificaciones Push de Promociones</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#7A7590] mt-1">
          Envía avisos directos a los celulares con la app de alyshop cuando tengas artículos en oferta.
        </p>
      </div>

      {/* Estado de configuración */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-2xl bg-[#FCE4EF] text-[#F472A8] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#7A7590]">Celulares suscritos</p>
            <p className="text-xl font-extrabold text-[#2E2A3B]">
              {data.activeDevicesCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 flex items-center gap-3.5 shadow-2xs">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              data.configured
                ? "bg-emerald-50 text-emerald-600"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            {data.configured ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#7A7590]">Firebase Cloud Messaging</p>
            <p className="text-sm font-bold text-[#2E2A3B] truncate">
              {data.configured ? `Activo (${data.projectId})` : "Pendiente de llaves"}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#F0E8F2] p-4 flex items-center gap-3.5 shadow-2xs">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              data.tableReady
                ? "bg-[#EEEAFB] text-[#6D4BB8]"
                : "bg-amber-50 text-amber-600"
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#7A7590]">Base de datos (SQL)</p>
            <p className="text-sm font-bold text-[#2E2A3B]">
              {data.tableReady ? "Tablas listas" : "Falta ejecutar SQL"}
            </p>
          </div>
        </div>
      </div>

      {(!data.configured || !data.tableReady) && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm space-y-1.5">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Pasos pendientes para activar el envío real:</span>
          </p>
          {!data.tableReady && (
            <p>
              • Ejecuta <code>supabase/migration_add_push_notifications.sql</code> en el SQL Editor de Supabase.
            </p>
          )}
          {!data.configured && (
            <p>
              • Agrega <code>FIREBASE_SERVICE_ACCOUNT_JSON</code> en tus variables de entorno de Vercel y <code>google-services.json</code> en <code>android-app/app/</code>.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario */}
        <form
          onSubmit={handleSend}
          className="lg:col-span-7 bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-7 space-y-5"
        >
          <div className="space-y-1">
            <label
              htmlFor="promo_product"
              className="text-xs font-bold text-[#6D4BB8] flex items-center gap-1.5"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Cargar datos desde un producto en promoción (opcional)</span>
            </label>
            <select
              id="promo_product"
              value={selectedProductId}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            >
              <option value="">-- Escribir mensaje personalizado --</option>
              {promoProducts.length > 0 && (
                <optgroup label="🔥 Productos con descuento / oferta">
                  {promoProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      🔥 {p.name} ({formatCOP(p.price)} antes {formatCOP(p.compare_price || 0)})
                    </option>
                  ))}
                </optgroup>
              )}
              {otherProducts.length > 0 && (
                <optgroup label="Otros productos activos">
                  {otherProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCOP(p.price)})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-start gap-2.5 ${
                feedback.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="notif_title" className="text-xs font-semibold text-[#2E2A3B]">
              Título de la notificación *
            </label>
            <input
              id="notif_title"
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="notif_body" className="text-xs font-semibold text-[#2E2A3B]">
              Mensaje *
            </label>
            <textarea
              id="notif_body"
              rows={3}
              required
              maxLength={240}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="notif_url" className="text-xs font-semibold text-[#2E2A3B]">
                Ruta al abrir (opcional)
              </label>
              <input
                id="notif_url"
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="/producto/mi-producto"
                className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="notif_img" className="text-xs font-semibold text-[#2E2A3B]">
                URL de imagen (opcional)
              </label>
              <input
                id="notif_img"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full py-3.5 px-6 rounded-2xl bg-[#F472A8] hover:bg-[#E35E96] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 disabled:opacity-70 cursor-pointer"
          >
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando a celulares...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Enviar notificación a todos los celulares</span>
              </>
            )}
          </button>
        </form>

        {/* Vista previa celular */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8]">
              Vista previa en el celular
            </h2>
            <div className="rounded-2xl bg-[#2E2A3B] p-4 space-y-3">
              <div className="bg-white rounded-2xl p-3.5 shadow-md space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#7A7590]">
                  <span className="font-bold text-[#F472A8] flex items-center gap-1">
                    <Bell className="w-3 h-3" /> alyshop
                  </span>
                  <span>Ahora</span>
                </div>
                <p className="text-xs font-extrabold text-[#2E2A3B] leading-snug">
                  {title || "Título de promoción"}
                </p>
                <p className="text-[11px] text-[#7A7590] leading-relaxed">
                  {body || "Mensaje de la promoción..."}
                </p>
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Vista previa"
                    className="w-full h-28 object-cover rounded-xl mt-2 border border-[#F0E8F2]"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Historial */}
          <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Últimos envíos</span>
            </h2>
            {data.campaigns.length === 0 ? (
              <p className="text-xs text-[#7A7590]">
                Aún no has enviado ninguna notificación promocional.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {data.campaigns.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-1"
                  >
                    <p className="text-xs font-bold text-[#2E2A3B]">{c.title}</p>
                    <p className="text-[11px] text-[#7A7590] line-clamp-2">{c.body}</p>
                    <div className="flex items-center justify-between text-[10px] text-[#6D4BB8] pt-1 font-semibold">
                      <span>Enviadas: {c.sent_count}</span>
                      <span>{new Date(c.created_at).toLocaleDateString("es-CO")}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
