"use client";

import { useState } from "react";
import {
  Tag,
  Zap,
  Plus,
  Trash2,
  Power,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Save,
} from "lucide-react";
import { Coupon, FlashDealsConfig, Product } from "@/types";
import {
  createCouponAction,
  deleteCouponAction,
  saveFlashDealsConfigAction,
  toggleCouponAction,
} from "@/app/actions/coupons";
import { formatCOP } from "@/lib/utils";

interface CouponsAdminViewProps {
  initialCoupons: Coupon[];
  initialFlashConfig: FlashDealsConfig;
  allProducts: Product[];
}

export function CouponsAdminView({
  initialCoupons,
  initialFlashConfig,
  allProducts,
}: CouponsAdminViewProps) {
  const [coupons, setCoupons] = useState<Coupon[]>(initialCoupons);
  const [flashConfig, setFlashConfig] = useState<FlashDealsConfig>(initialFlashConfig);

  // Form cupón nuevo
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);

  const [savingFlash, setSavingFlash] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);

    const res = await createCouponAction({
      code,
      description,
      discount_type: discountType,
      discount_value: Number(discountValue) || 0,
      min_order_amount: Number(minOrderAmount) || 0,
      max_discount_amount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
      max_uses: maxUses ? Number(maxUses) : null,
      expires_at: expiresAt || null,
    });

    if (res.success && res.coupon) {
      setCoupons((prev) => [res.coupon!, ...prev]);
      setCode("");
      setDescription("");
      setMaxDiscountAmount("");
      setMaxUses("");
      setExpiresAt("");
      setFeedback({ type: "ok", text: `Cupón ${res.coupon.code} creado correctamente.` });
    } else {
      setFeedback({ type: "error", text: res.error || "No se pudo crear el cupón." });
    }
    setCreating(false);
  };

  const handleToggle = async (coupon: Coupon) => {
    const next = !coupon.is_active;
    const res = await toggleCouponAction(coupon.id, next);
    if (res.success) {
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, is_active: next } : c))
      );
    }
  };

  const handleDelete = async (id: string) => {
    const res = await deleteCouponAction(id);
    if (res.success) {
      setCoupons((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const toggleFlashProduct = (productId: string) => {
    setFlashConfig((prev) => {
      const exists = prev.product_ids.includes(productId);
      return {
        ...prev,
        product_ids: exists
          ? prev.product_ids.filter((id) => id !== productId)
          : [...prev.product_ids, productId],
      };
    });
  };

  const handleSaveFlash = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFlash(true);
    setFeedback(null);
    const res = await saveFlashDealsConfigAction(flashConfig);
    if (res.success) {
      setFeedback({
        type: "ok",
        text: "Configuración de Ofertas Relámpago guardada.",
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "Error guardando Ofertas Relámpago.",
      });
    }
    setSavingFlash(false);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black text-[#2E2A3B] tracking-tight">
          Cupones y Ofertas Relámpago
        </h1>
        <p className="text-xs sm:text-sm text-[#7A7590]">
          Administra códigos promocionales y el bloque con reloj regresivo en la página principal (envío gratis activo desde $90.000).
        </p>
      </div>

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

      {/* SECCIÓN 1: CUPONES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateCoupon}
          className="lg:col-span-5 bg-white rounded-3xl border border-[#F0E8F2] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-[#F5EDF7]">
            <Tag className="w-4 h-4 text-[#6D4BB8]" />
            <h2 className="text-base font-extrabold text-[#2E2A3B]">Crear nuevo cupón</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Código *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Ej: ALY10, BIENVENIDO"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] uppercase font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Tipo *</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "fixed")}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              >
                <option value="percent">Porcentaje (%)</option>
                <option value="fixed">Valor fijo ($ COP)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Valor ({discountType === "percent" ? "%" : "$"}) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Compra mínima ($)</label>
              <input
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Tope dto. (opcional)</label>
              <input
                type="number"
                min={0}
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                placeholder="Ej: 25000"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Usos máx.</label>
              <input
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="Ilimitado"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Expira</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">Descripción</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej: 10% de descuento por primera compra"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-3 rounded-2xl bg-[#6D4BB8] hover:bg-[#5B3CA1] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Crear cupón</span>
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#F0E8F2] p-5 sm:p-6 space-y-4 shadow-xs">
          <h2 className="text-base font-extrabold text-[#2E2A3B] pb-2 border-b border-[#F5EDF7]">
            Cupones configurados ({coupons.length})
          </h2>

          {coupons.length === 0 ? (
            <p className="text-xs sm:text-sm text-[#7A7590]">
              Aún no hay cupones creados. Crea el primero desde el formulario.
            </p>
          ) : (
            <div className="space-y-2.5">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#31104C] text-white text-xs font-extrabold tracking-wider">
                        {c.code}
                      </span>
                      <span className="text-xs font-bold text-[#6D4BB8]">
                        {c.discount_type === "percent"
                          ? `${c.discount_value}% OFF`
                          : `${formatCOP(c.discount_value)} OFF`}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          c.is_active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {c.is_active ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7A7590]">
                      Usos: {c.used_count}
                      {c.max_uses ? ` / ${c.max_uses}` : ""} · Mín:{" "}
                      {c.min_order_amount > 0 ? formatCOP(c.min_order_amount) : "Sin mínimo"}
                      {c.expires_at
                        ? ` · Vence ${new Date(c.expires_at).toLocaleDateString("es-CO")}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(c)}
                      className="p-2 rounded-xl bg-white border border-[#F0E8F2] text-[#6D4BB8] hover:bg-[#FCE4EF] cursor-pointer"
                      title={c.is_active ? "Desactivar" : "Activar"}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="p-2 rounded-xl bg-white border border-[#F0E8F2] text-red-500 hover:bg-red-50 cursor-pointer"
                      title="Eliminar cupón"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SECCIÓN 2: OFERTAS RELÁMPAGO */}
      <form
        onSubmit={handleSaveFlash}
        className="bg-white rounded-3xl border border-[#F0E8F2] p-5 sm:p-6 space-y-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F5EDF7]">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#F472A8]" />
            <h2 className="text-base font-extrabold text-[#2E2A3B]">
              Ofertas Relámpago (Home)
            </h2>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2E2A3B] cursor-pointer">
            <input
              type="checkbox"
              checked={flashConfig.enabled}
              onChange={(e) =>
                setFlashConfig((prev) => ({ ...prev, enabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#6D4BB8]"
            />
            <span>Mostrar bloque en inicio</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#2E2A3B]">Título</label>
            <input
              type="text"
              value={flashConfig.title}
              onChange={(e) =>
                setFlashConfig((prev) => ({ ...prev, title: e.target.value }))
              }
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#2E2A3B]">Subtítulo</label>
            <input
              type="text"
              value={flashConfig.subtitle}
              onChange={(e) =>
                setFlashConfig((prev) => ({ ...prev, subtitle: e.target.value }))
              }
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#2E2A3B]">
              Ciclo reloj automático (horas)
            </label>
            <input
              type="number"
              min={1}
              max={72}
              value={flashConfig.rolling_hours || 12}
              onChange={(e) =>
                setFlashConfig((prev) => ({
                  ...prev,
                  rolling_hours: Number(e.target.value) || 12,
                }))
              }
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#2E2A3B]">
            Productos seleccionados ({flashConfig.product_ids.length} — si no marcas ninguno, muestra automáticamente los que tienen precio de oferta):
          </p>
          <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-2 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2]">
            {allProducts
              .filter((p) => p.is_active !== false)
              .map((p) => {
                const checked = flashConfig.product_ids.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? "bg-[#FCE4EF]/60 border-[#F472A8] font-semibold"
                        : "bg-white border-[#F0E8F2]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFlashProduct(p.id)}
                      className="accent-[#6D4BB8]"
                    />
                    <span className="truncate flex-1">{p.name}</span>
                    <span className="text-[11px] text-[#6D4BB8] shrink-0">
                      {formatCOP(p.price)}
                    </span>
                  </label>
                );
              })}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingFlash}
          className="px-6 py-3 rounded-2xl bg-[#31104C] hover:bg-[#46186C] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          {savingFlash ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>Guardar Ofertas Relámpago</span>
        </button>
      </form>
    </div>
  );
}
