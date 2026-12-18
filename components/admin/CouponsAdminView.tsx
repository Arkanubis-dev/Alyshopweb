"use client";

import { useMemo, useState } from "react";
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
  Sparkles,
  Truck,
  Percent,
  Wallet,
  Copy,
  Check,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  Coupon,
  CouponDiscountType,
  FlashDealsConfig,
  Product,
} from "@/types";
import {
  createCouponAction,
  deleteCouponAction,
  generateSingleUseCouponsAction,
  saveFlashDealsConfigAction,
  sendCouponByEmailAction,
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
  const [flashConfig, setFlashConfig] =
    useState<FlashDealsConfig>(initialFlashConfig);

  // =========================================================================
  // GENERADOR DE CUPONES ÚNICOS (1 SOLO USO PARA ENVÍO MANUAL POR CORREO)
  // =========================================================================
  const [genType, setGenType] =
    useState<CouponDiscountType>("free_shipping");
  const [genValue, setGenValue] = useState("5");
  const [genWalletAmount, setGenWalletAmount] = useState("10000");
  const [genQty, setGenQty] = useState("1");
  const [genIntendedEmail, setGenIntendedEmail] = useState("");
  const [genSendEmail, setGenSendEmail] = useState(true);
  const [genMinOrder, setGenMinOrder] = useState("0");
  const [genExpiresAt, setGenExpiresAt] = useState("");
  const [genDescription, setGenDescription] = useState("");
  const [generating, setGenerating] = useState(false);
  const [justGenerated, setJustGenerated] = useState<Coupon[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [emailTargetId, setEmailTargetId] = useState<string | null>(null);
  const [resendEmailInput, setResendEmailInput] = useState("");
  const [sendingCouponEmailId, setSendingCouponEmailId] = useState<string | null>(
    null
  );

  // Filtro lista de cupones
  const [listFilter, setListFilter] = useState<
    "todos" | "disponibles" | "redimidos" | "monedero" | "envio_gratis"
  >("todos");

  // Form cupón personalizado clásico
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] =
    useState<CouponDiscountType>("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);

  const [savingFlash, setSavingFlash] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const buildEmailDraft = (c: Coupon) => {
    const benefitText =
      c.discount_type === "free_shipping"
        ? "ENVÍO GRATIS en tu compra"
        : c.discount_type === "wallet_credit"
          ? `${formatCOP(c.discount_value)} de saldo en tu Monedero Virtual alyshop`
          : c.discount_type === "percent"
            ? `${c.discount_value}% de descuento en tu compra`
            : `${formatCOP(c.discount_value)} de descuento en tu compra`;

    const whereText =
      c.discount_type === "wallet_credit"
        ? "Ingresa a https://alyshopoficial.com/mi-cuenta con tu Gmail y redime este código en la sección 'Monedero Virtual'."
        : "Al hacer tu pedido en https://alyshopoficial.com/checkout, ingresa este código en el campo 'Redimir cupón o código de descuento'.";

    return (
      `¡Hola! 💜 De parte de alyshop te obsequiamos un código exclusivo de un solo uso para ${benefitText}:\n\n` +
      `Tu código: ${c.code}\n\n` +
      `${whereText}\n` +
      `Nota: Este código es válido para 1 único uso y se desactiva automáticamente apenas se redime.`
    );
  };

  const handleGenerateSingleUse = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setFeedback(null);

    const effectiveValue =
      genType === "free_shipping"
        ? 0
        : genType === "wallet_credit"
          ? Number(genWalletAmount) || 0
          : Number(genValue) || 0;

    const intendedClean = genIntendedEmail.trim();
    const qtyNum = Number(genQty) || 1;

    const res = await generateSingleUseCouponsAction({
      discount_type: genType,
      discount_value: effectiveValue,
      quantity: qtyNum,
      intended_email: intendedClean || undefined,
      send_email: genSendEmail,
      min_order_amount: Number(genMinOrder) || 0,
      expires_at: genExpiresAt || undefined,
      description: genDescription || undefined,
    });

    if (res.coupons && res.coupons.length > 0) {
      setCoupons((prev) => [...res.coupons!, ...prev]);
      setJustGenerated(res.coupons);
      setGenIntendedEmail("");
      setGenDescription("");
      if (res.emailSent && res.sentTo) {
        setFeedback({
          type: "ok",
          text: `¡Listo! Cupón ${res.coupons[0].code} generado y enviado automáticamente a ${res.sentTo} con la plantilla de Alyshop.`,
        });
      } else if (intendedClean && genSendEmail && qtyNum === 1) {
        setFeedback({
          type: "error",
          text: `Cupón ${res.coupons[0].code} creado, pero falló el envío automático de correo. Puedes reintentar o copiar el texto abajo.`,
        });
      } else {
        setFeedback({
          type: "ok",
          text: `¡Listo! Se generaron ${res.coupons.length} cupón(es) de un solo uso.`,
        });
      }
    } else {
      setFeedback({
        type: "error",
        text: res.error || "No se pudo generar el cupón único.",
      });
    }
    setGenerating(false);
  };

  const handleSendCouponEmail = async (coupon: Coupon, recipient: string) => {
    const cleanEmail = recipient.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setFeedback({
        type: "error",
        text: "Ingresa un Gmail válido antes de enviar el cupón.",
      });
      return;
    }

    setSendingCouponEmailId(coupon.id);
    setFeedback(null);
    const res = await sendCouponByEmailAction(coupon.id, cleanEmail);
    setSendingCouponEmailId(null);

    if (res.success && res.sentTo) {
      setCoupons((prev) =>
        prev.map((item) =>
          item.id === coupon.id ? { ...item, intended_email: res.sentTo } : item
        )
      );
      setJustGenerated((prev) =>
        prev.map((item) =>
          item.id === coupon.id ? { ...item, intended_email: res.sentTo } : item
        )
      );
      setEmailTargetId(null);
      setResendEmailInput("");
      setFeedback({
        type: "ok",
        text: `¡Correo enviado! El cupón ${coupon.code} fue enviado a ${res.sentTo} con la plantilla oficial de Alyshop.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "No se pudo enviar el cupón por correo.",
      });
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);

    const res = await createCouponAction({
      code,
      description,
      discount_type: discountType,
      discount_value:
        discountType === "free_shipping" ? 0 : Number(discountValue) || 0,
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
      setFeedback({
        type: "ok",
        text: `Cupón ${res.coupon.code} creado correctamente.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "No se pudo crear el cupón.",
      });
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

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => {
      const isRedeemed =
        Boolean(c.redeemed_at) ||
        (Boolean(c.max_uses) && c.used_count >= (c.max_uses || 0));
      if (listFilter === "disponibles") return c.is_active && !isRedeemed;
      if (listFilter === "redimidos") return isRedeemed || !c.is_active;
      if (listFilter === "monedero") return c.discount_type === "wallet_credit";
      if (listFilter === "envio_gratis")
        return c.discount_type === "free_shipping";
      return true;
    });
  }, [coupons, listFilter]);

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

  const formatCouponBenefit = (c: Coupon) => {
    if (c.discount_type === "free_shipping") return "Envío GRATIS";
    if (c.discount_type === "wallet_credit")
      return `Monedero +${formatCOP(c.discount_value)}`;
    if (c.discount_type === "percent") return `${c.discount_value}% OFF`;
    return `${formatCOP(c.discount_value)} OFF`;
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black text-[#2E2A3B] tracking-tight">
          Generador de Cupones Únicos, Promos y Flash
        </h1>
        <p className="text-xs sm:text-sm text-[#7A7590]">
          Genera códigos válidos por 1 único uso (Envío gratis, % descuento o Saldo en Monedero Virtual) para enviarlos por correo y auditar quién los redimió.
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

      {/* SECCIÓN 0: GENERADOR DE CUPONES ÚNICOS */}
      <div className="bg-gradient-to-br from-[#FAF5FB] via-white to-[#FFF7FB] rounded-3xl border border-[#E6DCEB] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0E8F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#6D4BB8] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#F472A8]" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#2E2A3B]">
                Generador de Cupones de Un Solo Uso
              </h2>
              <p className="text-xs text-[#7A7590]">
                Se invalidan automáticamente apenas el cliente los redime (queda registrado su Gmail y fecha).
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEEAFB] text-[#6D4BB8] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Uso único estricto
          </span>
        </div>

        <form onSubmit={handleGenerateSingleUse} className="space-y-4">
          {/* Selector de beneficio */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(
              [
                {
                  id: "free_shipping",
                  label: "Envío Gratis",
                  sub: "Sin costo de envío",
                  icon: Truck,
                },
                {
                  id: "percent",
                  label: "5% Descuento",
                  sub: "O % personalizado",
                  icon: Percent,
                },
                {
                  id: "wallet_credit",
                  label: "Monedero Virtual",
                  sub: "Saldo acreditable",
                  icon: Wallet,
                },
                {
                  id: "fixed",
                  label: "Valor Fijo ($)",
                  sub: "Descuento directo",
                  icon: Tag,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = genType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGenType(opt.id)}
                  className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    active
                      ? "border-[#6D4BB8] bg-[#EEEAFB]/70"
                      : "border-[#F0E8F2] bg-white hover:border-[#D8C5EC]"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? "bg-[#6D4BB8] text-white"
                        : "bg-[#FAF5FB] text-[#6D4BB8]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#2E2A3B]">
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-[#7A7590]">{opt.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            {genType === "percent" && (
              <div className="space-y-1">
                <label className="font-bold text-[#2E2A3B]">
                  Porcentaje (%) *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={95}
                    required
                    value={genValue}
                    onChange={(e) => setGenValue(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB] font-extrabold"
                  />
                  {["5", "10", "15"].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setGenValue(p)}
                      className={`px-2 rounded-xl font-bold border cursor-pointer ${
                        genValue === p
                          ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                          : "bg-white text-[#6D4BB8] border-[#E6DCEB]"
                      }`}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            {genType === "fixed" && (
              <div className="space-y-1">
                <label className="font-bold text-[#2E2A3B]">
                  Valor descuento ($ COP) *
                </label>
                <input
                  type="number"
                  min={500}
                  required
                  value={genValue}
                  onChange={(e) => setGenValue(e.target.value)}
                  placeholder="Ej: 15000"
                  className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB] font-extrabold"
                />
              </div>
            )}

            {genType === "wallet_credit" && (
              <div className="space-y-1 lg:col-span-2">
                <label className="font-bold text-[#2E2A3B]">
                  Saldo para Monedero Virtual ($ COP) *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <input
                    type="number"
                    min={1000}
                    required
                    value={genWalletAmount}
                    onChange={(e) => setGenWalletAmount(e.target.value)}
                    className="flex-1 min-w-[110px] p-2.5 rounded-xl bg-white border border-[#E6DCEB] font-extrabold"
                  />
                  {["5000", "10000", "20000", "50000"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setGenWalletAmount(amt)}
                      className={`px-2.5 py-2 rounded-xl font-bold border cursor-pointer ${
                        genWalletAmount === amt
                          ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                          : "bg-white text-[#6D4BB8] border-[#E6DCEB]"
                      }`}
                    >
                      ${(Number(amt) / 1000).toFixed(0)}k
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="font-bold text-[#2E2A3B]">Cantidad (1-20)</label>
              <input
                type="number"
                min={1}
                max={20}
                value={genQty}
                onChange={(e) => setGenQty(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB] font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#2E2A3B]">
                Gmail del cliente (envío automático)
              </label>
              <input
                type="email"
                value={genIntendedEmail}
                onChange={(e) => setGenIntendedEmail(e.target.value)}
                placeholder="cliente@gmail.com"
                className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB]"
              />
            </div>

            {genType !== "wallet_credit" && (
              <div className="space-y-1">
                <label className="font-bold text-[#2E2A3B]">
                  Compra mínima ($)
                </label>
                <input
                  type="number"
                  min={0}
                  value={genMinOrder}
                  onChange={(e) => setGenMinOrder(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB]"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="font-bold text-[#2E2A3B]">
                Vence (opcional)
              </label>
              <input
                type="date"
                value={genExpiresAt}
                onChange={(e) => setGenExpiresAt(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="font-bold text-[#2E2A3B]">
                Nota interna / descripción (opcional)
              </label>
              <input
                type="text"
                value={genDescription}
                onChange={(e) => setGenDescription(e.target.value)}
                placeholder="Ej: Premio beta tester / compensación envío"
                className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB]"
              />
            </div>
          </div>

          {(Number(genQty) || 1) === 1 && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5E546E] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={genSendEmail}
                onChange={(e) => setGenSendEmail(e.target.checked)}
                className="w-4 h-4 accent-[#6D4BB8] rounded"
              />
              <span>
                Enviar automáticamente por correo con la plantilla oficial de
                Alyshop cuando ingrese un Gmail
              </span>
            </label>
          )}

          <div>
            <button
              type="submit"
              disabled={generating}
              className="px-6 py-3 rounded-2xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : genIntendedEmail.trim() &&
                genSendEmail &&
                (Number(genQty) || 1) === 1 ? (
                <Send className="w-4 h-4 text-[#F472A8]" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#F472A8]" />
              )}
              <span>
                {genIntendedEmail.trim() &&
                genSendEmail &&
                (Number(genQty) || 1) === 1
                  ? "Generar y enviar cupón por correo"
                  : "Generar código único"}
              </span>
            </button>
          </div>
        </form>

        {/* Códigos recién generados */}
        {justGenerated.length > 0 && (
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-900">
                Códigos generados listos para copiar y enviar por correo:
              </span>
              <button
                type="button"
                onClick={() => setJustGenerated([])}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                Ocultar
              </button>
            </div>
            <div className="space-y-2">
              {justGenerated.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-lg bg-[#31104C] text-white font-black tracking-wider">
                      {c.code}
                    </span>
                    <span className="font-bold text-[#6D4BB8]">
                      {formatCouponBenefit(c)}
                    </span>
                    {c.intended_email && (
                      <span className="text-[#7A7590]">
                        • Para: {c.intended_email}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(c.code, `code-${c.id}`)}
                      className="px-3 py-1.5 rounded-xl bg-[#EEEAFB] text-[#6D4BB8] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === `code-${c.id}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copiar código</span>
                    </button>
                    {c.intended_email && (
                      <button
                        type="button"
                        disabled={sendingCouponEmailId === c.id}
                        onClick={() =>
                          handleSendCouponEmail(c, c.intended_email!)
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {sendingCouponEmailId === c.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>Reenviar correo</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        copyText(buildEmailDraft(c), `mail-${c.id}`)
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === `mail-${c.id}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                      <span>Copiar texto para Gmail</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECCIÓN 1: LISTADO CON AUDITORÍA + CREAR MANUAL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateCoupon}
          className="lg:col-span-4 bg-white rounded-3xl border border-[#F0E8F2] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-[#F5EDF7]">
            <Tag className="w-4 h-4 text-[#6D4BB8]" />
            <h2 className="text-base font-extrabold text-[#2E2A3B]">
              Crear cupón manual (campañas)
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Código *
              </label>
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
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Tipo *
              </label>
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as CouponDiscountType)
                }
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              >
                <option value="percent">Porcentaje (%)</option>
                <option value="fixed">Valor fijo ($ COP)</option>
                <option value="free_shipping">Envío gratis</option>
                <option value="wallet_credit">Monedero virtual ($)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Valor ({discountType === "percent" ? "%" : "$"})
              </label>
              <input
                type="number"
                min={discountType === "free_shipping" ? 0 : 1}
                disabled={discountType === "free_shipping"}
                required={discountType !== "free_shipping"}
                value={discountType === "free_shipping" ? "0" : discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] disabled:opacity-50"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Compra mínima ($)
              </label>
              <input
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Tope dto. (opc.)
              </label>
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
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Usos máx.
              </label>
              <input
                type="number"
                min={1}
                value={discountType === "wallet_credit" ? "1" : maxUses}
                disabled={discountType === "wallet_credit"}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="Ilimitado"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Expira
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#2E2A3B]">
                Descripción
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej: 10% descuento campaña"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-3 rounded-2xl bg-[#31104C] hover:bg-[#46186C] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            {creating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>Crear cupón</span>
          </button>
        </form>

        <div className="lg:col-span-8 bg-white rounded-3xl border border-[#F0E8F2] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F5EDF7]">
            <h2 className="text-base font-extrabold text-[#2E2A3B]">
              Historial y Control de Cupones ({filteredCoupons.length})
            </h2>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {(
                [
                  { id: "todos", label: "Todos" },
                  { id: "disponibles", label: "Disponibles" },
                  { id: "redimidos", label: "Redimidos" },
                  { id: "monedero", label: "Monedero" },
                  { id: "envio_gratis", label: "Envío gratis" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setListFilter(f.id)}
                  className={`px-2.5 py-1 rounded-xl font-bold border cursor-pointer ${
                    listFilter === f.id
                      ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                      : "bg-[#FAF5FB] text-[#7A7590] border-[#F0E8F2]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCoupons.length === 0 ? (
            <p className="text-xs sm:text-sm text-[#7A7590]">
              No hay cupones en esta vista.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredCoupons.map((c) => {
                const isRedeemed =
                  Boolean(c.redeemed_at) ||
                  (Boolean(c.max_uses) && c.used_count >= (c.max_uses || 0));
                return (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                      isRedeemed
                        ? "bg-stone-50 border-stone-200"
                        : "bg-[#FAF5FB] border-[#F0E8F2]"
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#31104C] text-white text-xs font-extrabold tracking-wider">
                          {c.code}
                        </span>
                        <span className="text-xs font-extrabold text-[#6D4BB8]">
                          {formatCouponBenefit(c)}
                        </span>
                        {c.is_single_use && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            1 uso único
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isRedeemed
                              ? "bg-purple-100 text-[#6D4BB8]"
                              : c.is_active
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-stone-200 text-stone-600"
                          }`}
                        >
                          {isRedeemed
                            ? "Redimido"
                            : c.is_active
                              ? "Disponible"
                              : "Inactivo"}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#7A7590]">
                        Usos: {c.used_count}
                        {c.max_uses ? ` / ${c.max_uses}` : ""}
                        {c.min_order_amount > 0
                          ? ` · Mín: ${formatCOP(c.min_order_amount)}`
                          : ""}
                        {c.expires_at
                          ? ` · Vence ${new Date(c.expires_at).toLocaleDateString("es-CO")}`
                          : ""}
                        {c.intended_email
                          ? ` · Asignado a: ${c.intended_email}`
                          : ""}
                      </p>

                      {(c.redeemed_by_email || c.redeemed_at) && (
                        <p className="text-[11px] font-bold text-[#065F46] bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1 inline-flex flex-wrap items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Redimido por{" "}
                            <strong>{c.redeemed_by_email || "cliente"}</strong>
                            {c.redeemed_at
                              ? ` el ${new Date(c.redeemed_at).toLocaleString("es-CO")}`
                              : ""}
                            {c.redeemed_order_code
                              ? ` (${
                                  c.redeemed_order_code === "MONEDERO"
                                    ? "Monedero Virtual"
                                    : `Pedido ${c.redeemed_order_code}`
                                })`
                              : ""}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isRedeemed && c.is_active && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (emailTargetId === c.id) {
                                setEmailTargetId(null);
                              } else {
                                setEmailTargetId(c.id);
                                setResendEmailInput(c.intended_email || "");
                              }
                            }}
                            className="p-2 rounded-xl bg-white border border-[#F0E8F2] text-[#EC4899] hover:bg-[#FCE4EF] cursor-pointer"
                            title="Enviar o reenviar cupón por correo"
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(c.code, `row-${c.id}`)}
                            className="p-2 rounded-xl bg-white border border-[#F0E8F2] text-[#6D4BB8] hover:bg-[#EEEAFB] cursor-pointer"
                            title="Copiar código"
                          >
                            {copiedId === `row-${c.id}` ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </>
                      )}
                      {!isRedeemed && (
                        <button
                          type="button"
                          onClick={() => handleToggle(c)}
                          className="p-2 rounded-xl bg-white border border-[#F0E8F2] text-[#6D4BB8] hover:bg-[#FCE4EF] cursor-pointer"
                          title={c.is_active ? "Desactivar" : "Activar"}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        className="p-2 rounded-xl bg-white border border-[#F0E8F2] text-red-500 hover:bg-red-50 cursor-pointer"
                        title="Eliminar cupón"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {emailTargetId === c.id && !isRedeemed && c.is_active && (
                      <div className="w-full pt-2.5 mt-1 border-t border-[#F0E8F2] flex flex-wrap items-center gap-2">
                        <input
                          type="email"
                          value={resendEmailInput}
                          onChange={(e) => setResendEmailInput(e.target.value)}
                          placeholder="cliente@gmail.com"
                          className="flex-1 min-w-[200px] text-xs p-2 rounded-xl bg-white border border-[#E6DCEB]"
                        />
                        <button
                          type="button"
                          disabled={sendingCouponEmailId === c.id}
                          onClick={() =>
                            handleSendCouponEmail(c, resendEmailInput)
                          }
                          className="px-3.5 py-2 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {sendingCouponEmailId === c.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>Enviar plantilla por correo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEmailTargetId(null)}
                          className="px-2.5 py-2 rounded-xl text-xs font-bold text-[#7A7590] hover:bg-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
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
                setFlashConfig((prev) => ({
                  ...prev,
                  enabled: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-[#6D4BB8]"
            />
            <span>Mostrar bloque en inicio</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#2E2A3B]">
              Título
            </label>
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
            <label className="text-xs font-semibold text-[#2E2A3B]">
              Subtítulo
            </label>
            <input
              type="text"
              value={flashConfig.subtitle}
              onChange={(e) =>
                setFlashConfig((prev) => ({
                  ...prev,
                  subtitle: e.target.value,
                }))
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
