"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Truck,
  MapPin,
  User,
  Phone,
  FileText,
  AlertCircle,
  Loader2,
  ChevronRight,
  ShieldCheck,
  Mail,
  CreditCard,
  CheckCircle2,
  LogOut,
  Wallet,
} from "lucide-react";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { checkoutSchema, CheckoutSchemaType } from "@/lib/validations/checkout";
import { createOrderAction } from "@/app/actions/order";
import { getMyWalletAction } from "@/app/actions/wallet";
import {
  CustomerAccountState,
  getCurrentCustomerProfileAction,
  saveCustomerProfileAction,
} from "@/app/actions/customer-profile";
import { signOutCustomer } from "@/lib/customer-auth";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { useCartStore } from "@/store/useCartStore";
import { formatCOP } from "@/lib/utils";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/promotions";
import { FreeShippingBar } from "./FreeShippingBar";
import { CouponBox } from "./CouponBox";

export function CheckoutView() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [accountState, setAccountState] = useState<CustomerAccountState | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [useWallet, setUseWallet] = useState<boolean>(false);

  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const appliedCoupon = useCartStore((state) => state.appliedCoupon);
  const getSubtotal = useCartStore((state) => state.getSubtotal);
  const getDiscountAmount = useCartStore((state) => state.getDiscountAmount);
  const getFinalSubtotal = useCartStore((state) => state.getFinalSubtotal);
  const hasHydrated = useCartStore((state) => state.hasHydrated);

  const subtotal = hasHydrated ? getSubtotal() : 0;
  const discountAmount = hasHydrated ? getDiscountAmount() : 0;
  const finalSubtotal = hasHydrated ? getFinalSubtotal() : 0;
  const walletApplied = useWallet ? Math.min(walletBalance, finalSubtotal) : 0;
  const payableTotal = Math.max(0, finalSubtotal - walletApplied);
  const hasFreeShippingByCoupon = appliedCoupon?.discount_type === "free_shipping";
  const hasFreeShipping =
    finalSubtotal >= FREE_SHIPPING_THRESHOLD || hasFreeShippingByCoupon;
  const cartItems = hasHydrated ? items : [];

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutSchemaType>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customer_name: "",
      customer_id_number: "",
      customer_phone: "",
      customer_email: "",
      city: "Bogotá",
      neighborhood: "",
      address: "",
      indications: "",
      delivery_method: "envio",
      notes: "",
    },
  });

  useEffect(() => {
    let active = true;
    (async () => {
      const [state, walletRes] = await Promise.all([
        getCurrentCustomerProfileAction(),
        getMyWalletAction(),
      ]);
      if (!active) return;
      setAccountState(state);
      if (walletRes.authenticated) {
        setWalletBalance(walletRes.wallet.balance);
      }
      if (state.authenticated && state.profile) {
        const p = state.profile;
        if (p.full_name) setValue("customer_name", p.full_name);
        if (p.id_number) setValue("customer_id_number", p.id_number);
        if (p.phone) setValue("customer_phone", p.phone);
        if (p.email) setValue("customer_email", p.email);
        if (p.city) setValue("city", p.city);
        if (p.neighborhood) setValue("neighborhood", p.neighborhood);
        if (p.address) setValue("address", p.address);
        if (p.indications) setValue("indications", p.indications);
      }
      setAuthLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [setValue]);

  const handleSwitchAccount = async () => {
    await signOutCustomer();
    setAccountState({ authenticated: false, profile: null, orders: [] });
  };

  const selectedDelivery = watch("delivery_method");

  const onSubmit = async (data: CheckoutSchemaType) => {
    if (!accountState?.authenticated) {
      setServerError("Debes iniciar sesión con tu cuenta de Google para completar tu compra.");
      return;
    }

    if (cartItems.length === 0) {
      setServerError("Tu carrito está vacío. Agrega productos antes de continuar.");
      return;
    }

    try {
      setIsSubmitting(true);
      setServerError(null);

      // Guardar/actualizar el perfil del cliente con cualquier modificación hecha antes del pedido
      await saveCustomerProfileAction({
        full_name: data.customer_name,
        id_number: data.customer_id_number,
        phone: data.customer_phone,
        city: data.city,
        neighborhood: data.neighborhood,
        address: data.address,
        indications: data.indications || "",
      });

      const cartPayload = cartItems.map((item) => ({
        product_id: item.product.id,
        name: item.product.name,
        price: item.product.price,
        quantity: item.quantity,
        image_url: item.product.images[0]?.url,
      }));

      const result = await createOrderAction(
        data,
        cartPayload,
        appliedCoupon?.code,
        useWallet
      );

      if (!result.success) {
        setServerError(result.error || "No se pudo procesar el pedido. Por favor verifica tus datos.");
        setIsSubmitting(false);
        return;
      }

      // Limpiar carrito en el cliente
      clearCart();

      // Abrir WhatsApp en pestaña nueva
      if (result.whatsapp_url) {
        window.open(result.whatsapp_url, "_blank");
      }

      // Redirigir a la página de confirmación del pedido
      router.push(`/pedido/${result.order_code}?token=${result.public_token}`);
    } catch (err: unknown) {
      console.error("Error submitting checkout:", err);
      setServerError("Ocurrió un problema de conexión al registrar tu pedido. Intenta nuevamente.");
      setIsSubmitting(false);
    }
  };

  if (hasHydrated && cartItems.length === 0) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#2E2A3B]">No hay productos en el carrito</h1>
        <p className="text-sm text-[#7A7590]">Agrega productos antes de completar tu pedido.</p>
        <Link
          href="/"
          className="inline-flex px-6 py-2.5 bg-[#F472A8] text-white text-sm font-bold rounded-xl shadow-xs"
        >
          Ir al catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6 space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#7A7590]">
        <Link href="/" className="hover:text-[#6D4BB8] transition-colors">
          Inicio
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#7A7590]/50" />
        <Link href="/carrito" className="hover:text-[#6D4BB8] transition-colors">
          Carrito
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#7A7590]/50" />
        <span className="font-semibold text-[#6D4BB8]">Finalizar Compra</span>
      </nav>

      {/* Server Error Alert */}
      {serverError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-3 animate-in fade-in">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <div className="text-xs sm:text-sm">
            <strong className="block font-bold">Atención:</strong>
            <span>{serverError}</span>
          </div>
        </div>
      )}

      {/* Main Checkout Grid */}
      {authLoading ? (
        <div className="bg-white rounded-3xl border border-[#F0E8F2] p-12 flex flex-col items-center justify-center gap-3 text-[#7A7590]">
          <Loader2 className="w-8 h-8 animate-spin text-[#F472A8]" />
          <p className="text-sm font-medium">Verificando tu sesión de Google...</p>
        </div>
      ) : !accountState?.authenticated ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Google Sign-In Gate (lg: 7 cols) */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 sm:p-10 space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FCE4EF] to-[#EEEAFB] flex items-center justify-center mx-auto text-[#6D4BB8]">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#2E2A3B] tracking-tight">
                Inicia sesión con Google para comprar
              </h1>
              <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
                Para proteger tu compra y guardar tu nombre, cédula, celular y dirección de entrega en tu perfil, ingresa con tu cuenta de Google. Tus productos del carrito siguen aquí seguros.
              </p>
            </div>

            <div className="max-w-sm mx-auto">
              <GoogleLoginButton
                nextPath="/checkout"
                label="Continuar con Google para comprar"
              />
            </div>

            <p className="text-[11px] text-[#7A7590]">
              Si ya compraste antes, tus datos de envío se completarán automáticamente.
            </p>
          </div>

          {/* Cart Snapshot (lg: 5 cols) */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#2E2A3B] pb-3 border-b border-[#FAF5FC]">
              Tu pedido ({cartItems.length} {cartItems.length === 1 ? "ítem" : "ítems"})
            </h2>
            <div className="max-h-60 overflow-y-auto space-y-3 pr-1 divide-y divide-[#FAF5FC]">
              {cartItems.map((item) => (
                <div key={item.product.id} className="pt-2 first:pt-0 flex items-center gap-3">
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#FAF5FB] border border-[#F0E8F2] shrink-0">
                    <Image
                      src={item.product.images[0]?.url || "/placeholder.png"}
                      alt={item.product.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#2E2A3B] truncate">{item.product.name}</p>
                    <p className="text-[11px] text-[#7A7590]">
                      Cantidad: {item.quantity} x {formatCOP(item.product.price)}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#6D4BB8] shrink-0">
                    {formatCOP(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#F0E8F2] flex items-center justify-between">
              <span className="text-sm font-bold text-[#2E2A3B]">TOTAL:</span>
              <span className="text-xl font-extrabold text-[#6D4BB8]">{formatCOP(subtotal)}</span>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Form Column (lg: 7 cols) */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-8 space-y-6">
              {/* Sesión Google verificada */}
              <div className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#E4D5E8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#6D4BB8]">Cuenta Google verificada</p>
                    <p className="text-xs text-[#2E2A3B] truncate">{accountState.profile?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Link
                    href="/mi-cuenta"
                    className="text-[11px] font-semibold text-[#6D4BB8] hover:underline"
                  >
                    Mi perfil
                  </Link>
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A7590] hover:text-red-600 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Cambiar</span>
                  </button>
                </div>
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#2E2A3B] tracking-tight">
                  Finalizar Compra
                </h1>
                <p className="text-xs sm:text-sm text-[#7A7590] mt-1">
                  Verifica o actualiza tus datos personales y dirección de entrega. Se guardarán automáticamente en tu perfil para próximas compras.
                </p>
              </div>

              {/* Personal Data */}
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-1 border-b border-[#F0E8F2]">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8] flex items-center gap-2">
                    <User className="w-4 h-4" />
                    <span>1. Datos del Cliente</span>
                  </h2>
                  <span className="text-[11px] text-[#F472A8] font-bold">* Todos los campos son obligatorios</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* 1. Nombre y apellido */}
                  <div className="space-y-1">
                    <label htmlFor="customer_name" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#6D4BB8]" />
                      <span>Nombre y apellido completo *</span>
                    </label>
                    <input
                      id="customer_name"
                      type="text"
                      {...register("customer_name")}
                      placeholder="Ej: Carolina Gómez"
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8] focus:ring-2 focus:ring-[#FCE4EF]"
                    />
                    {errors.customer_name && (
                      <p className="text-[11px] text-red-500 font-medium">
                        {errors.customer_name.message}
                      </p>
                    )}
                  </div>

                  {/* 2. Celular */}
                  <div className="space-y-1">
                    <label htmlFor="customer_phone" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#25D366]" />
                      <span>Celular (WhatsApp de contacto) *</span>
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3 text-xs text-[#7A7590] font-semibold">
                        +57
                      </span>
                      <input
                        id="customer_phone"
                        type="tel"
                        maxLength={10}
                        {...register("customer_phone")}
                        placeholder="3001234567"
                        className="w-full text-xs sm:text-sm pl-11 pr-3 py-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8] focus:ring-2 focus:ring-[#FCE4EF]"
                      />
                    </div>
                    {errors.customer_phone && (
                      <p className="text-[11px] text-red-500 font-medium">
                        {errors.customer_phone.message}
                      </p>
                    )}
                  </div>

                  {/* 3. Cédula (Abajo de Nombre y Celular) */}
                  <div className="space-y-1">
                    <label htmlFor="customer_id_number" className="text-xs font-semibold text-[#2E2A3B] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[#6D4BB8]" />
                        <span>Cédula / Documento de identidad *</span>
                      </span>
                      <span className="text-[10px] text-[#7A7590] font-normal">Identificación</span>
                    </label>
                    <input
                      id="customer_id_number"
                      type="text"
                      {...register("customer_id_number")}
                      placeholder="Ej: 1020789456"
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8] focus:ring-2 focus:ring-[#FCE4EF]"
                    />
                    {errors.customer_id_number && (
                      <p className="text-[11px] text-red-500 font-medium">
                        {errors.customer_id_number.message}
                      </p>
                    )}
                  </div>

                  {/* 4. Correo Electrónico (Vinculado a Google) */}
                  <div className="space-y-1">
                    <label htmlFor="customer_email" className="text-xs font-semibold text-[#2E2A3B] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#6D4BB8]" />
                        <span>Correo de tu cuenta Google *</span>
                      </span>
                      <span className="text-[10px] text-emerald-600 font-semibold">Verificado</span>
                    </label>
                    <input
                      id="customer_email"
                      type="email"
                      readOnly
                      {...register("customer_email")}
                      placeholder="tuemail@gmail.com"
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#F4EFF7] border border-[#F0E8F2] text-[#7A7590] cursor-not-allowed focus:outline-none"
                    />
                    {errors.customer_email && (
                      <p className="text-[11px] text-red-500 font-medium">
                        {errors.customer_email.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Delivery Method */}
              <div className="space-y-3 pt-4 border-t border-[#F0E8F2]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8] flex items-center gap-2">
                  <Truck className="w-4 h-4" />
                  <span>2. Método de entrega</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`p-3.5 rounded-2xl border-2 cursor-pointer flex items-center gap-3 transition-all ${selectedDelivery === "envio"
                        ? "border-[#F472A8] bg-[#FCE4EF]/30"
                        : "border-[#F0E8F2] bg-[#FAF5FB] hover:border-[#D6C2E2]"
                      }`}
                  >
                    <input
                      type="radio"
                      value="envio"
                      {...register("delivery_method")}
                      className="accent-[#F472A8] w-4 h-4"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#2E2A3B]">Envío a domicilio</p>
                      <p className="text-[11px] text-[#7A7590]">Directo a tu casa u oficina</p>
                    </div>
                  </label>

                  <label
                    className={`p-3.5 rounded-2xl border-2 cursor-pointer flex items-center gap-3 transition-all ${selectedDelivery === "recoger"
                        ? "border-[#F472A8] bg-[#FCE4EF]/30"
                        : "border-[#F0E8F2] bg-[#FAF5FB] hover:border-[#D6C2E2]"
                      }`}
                  >
                    <input
                      type="radio"
                      value="recoger"
                      {...register("delivery_method")}
                      className="accent-[#F472A8] w-4 h-4"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#2E2A3B]">Recoger personalmente</p>
                      <p className="text-[11px] text-[#7A7590]">En punto de entrega (Bogotá)</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Address Details */}
              <div className="space-y-4 pt-4 border-t border-[#F0E8F2]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8] flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  <span>3. Dirección de entrega</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Ciudad */}
                  <div className="space-y-1">
                    <label htmlFor="city" className="text-xs font-semibold text-[#2E2A3B]">
                      Ciudad / Municipio *
                    </label>
                    <input
                      id="city"
                      type="text"
                      {...register("city")}
                      placeholder="Ej: Bogotá, Medellín, Cali..."
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
                    />
                    {errors.city && (
                      <p className="text-[11px] text-red-500 font-medium">{errors.city.message}</p>
                    )}
                  </div>

                  {/* Barrio */}
                  <div className="space-y-1">
                    <label htmlFor="neighborhood" className="text-xs font-semibold text-[#2E2A3B]">
                      Barrio *
                    </label>
                    <input
                      id="neighborhood"
                      type="text"
                      {...register("neighborhood")}
                      placeholder="Ej: San Fernando, El Poblado..."
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
                    />
                    {errors.neighborhood && (
                      <p className="text-[11px] text-red-500 font-medium">
                        {errors.neighborhood.message}
                      </p>
                    )}
                  </div>

                  {/* Dirección */}
                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="address" className="text-xs font-semibold text-[#2E2A3B]">
                      Dirección exacta (calle, carrera, número) *
                    </label>
                    <input
                      id="address"
                      type="text"
                      {...register("address")}
                      placeholder="Ej: Calle 10 # 5-20"
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
                    />
                    {errors.address && (
                      <p className="text-[11px] text-red-500 font-medium">
                        {errors.address.message}
                      </p>
                    )}
                  </div>

                  {/* Indicaciones adicionales */}
                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="indications" className="text-xs font-semibold text-[#2E2A3B]">
                      Indicaciones adicionales (Apto, torre, conjunto, color de fachada - opcional)
                    </label>
                    <input
                      id="indications"
                      type="text"
                      {...register("indications")}
                      placeholder="Ej: Apto 302 Torre B, conjunto Alameda"
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
                    />
                  </div>

                  {/* Notas */}
                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="notes" className="text-xs font-semibold text-[#2E2A3B]">
                      Notas o comentarios para la tienda (opcional)
                    </label>
                    <textarea
                      id="notes"
                      rows={2}
                      {...register("notes")}
                      placeholder="Horario preferido de entrega o detalles adicionales..."
                      className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Summary Column (lg: 5 cols) */}
            <div className="lg:col-span-5 space-y-5 sticky top-22">
              <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 space-y-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#2E2A3B] pb-3 border-b border-[#FAF5FC]">
                  Resumen del pedido ({cartItems.length} {cartItems.length === 1 ? "ítem" : "ítems"})
                </h2>

                {/* Items List Snapshot */}
                <div className="max-h-60 overflow-y-auto space-y-3 pr-1 divide-y divide-[#FAF5FC]">
                  {cartItems.map((item) => (
                    <div key={item.product.id} className="pt-2 first:pt-0 flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#FAF5FB] border border-[#F0E8F2] shrink-0">
                        <Image
                          src={item.product.images[0]?.url || "/placeholder.png"}
                          alt={item.product.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#2E2A3B] truncate">{item.product.name}</p>
                        <p className="text-[11px] text-[#7A7590]">
                          Cantidad: {item.quantity} x {formatCOP(item.product.price)}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#6D4BB8] shrink-0">
                        {formatCOP(item.product.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Free shipping & coupon */}
                <FreeShippingBar
                  amount={finalSubtotal}
                  freeByCoupon={hasFreeShippingByCoupon}
                />
                <CouponBox
                  onWalletCredited={(newBalance) => {
                    setWalletBalance(newBalance);
                    setUseWallet(true);
                  }}
                />

                {walletBalance > 0 && (
                  <label className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#E0D4F0] flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Wallet className="w-4 h-4 text-[#6D4BB8] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-[#2E2A3B] block">
                          Usar Monedero Virtual
                        </span>
                        <span className="text-[11px] text-[#6D4BB8] font-bold">
                          Saldo disponible: {formatCOP(walletBalance)}
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={useWallet}
                      onChange={(e) => setUseWallet(e.target.checked)}
                      className="w-4 h-4 accent-[#6D4BB8] shrink-0"
                    />
                  </label>
                )}

                {/* Totals */}
                <div className="space-y-2 pt-3 border-t border-[#F0E8F2] text-xs sm:text-sm">
                  <div className="flex items-center justify-between text-[#7A7590]">
                    <span>Subtotal:</span>
                    <span className="font-semibold text-[#2E2A3B]">{formatCOP(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && appliedCoupon && (
                    <div className="flex items-center justify-between text-[#059669] font-semibold">
                      <span>Cupón ({appliedCoupon.code}):</span>
                      <span>-{formatCOP(discountAmount)}</span>
                    </div>
                  )}
                  {walletApplied > 0 && (
                    <div className="flex items-center justify-between text-[#6D4BB8] font-semibold">
                      <span>Monedero virtual:</span>
                      <span>-{formatCOP(walletApplied)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#7A7590]">
                    <span>Envío:</span>
                    <span className="font-semibold text-[#28795A]">
                      {selectedDelivery === "recoger"
                        ? "Gratis (Recoger)"
                        : hasFreeShippingByCoupon
                          ? "GRATIS por cupón 🎉"
                          : hasFreeShipping
                            ? "GRATIS 🎉"
                            : "Por confirmar"}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#F0E8F2] flex items-center justify-between">
                    <span className="text-sm font-bold text-[#2E2A3B]">TOTAL:</span>
                    <span className="text-xl font-extrabold text-[#6D4BB8]">{formatCOP(payableTotal)}</span>
                  </div>
                </div>

                {/* WhatsApp explanation */}
                <div className="p-3 bg-[#25D366]/10 rounded-2xl border border-[#25D366]/20 flex items-start gap-2.5">
                  <WhatsAppIcon className="w-5 h-5 text-[#25D366] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-[#2E2A3B] leading-relaxed">
                    Al pulsar el botón, tu pedido se guardará en nuestro sistema y se abrirá WhatsApp con el resumen listo para enviar al <strong>+57 321 305 2913</strong>.
                  </p>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all shadow-md active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Guardando pedido...</span>
                    </>
                  ) : (
                    <>
                      <WhatsAppIcon className="w-5 h-5 text-white shrink-0" />
                      <span>Enviar pedido por WhatsApp</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-2 text-[11px] text-[#7A7590] text-center">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#6D4BB8]" />
                  <span>Tus datos se usan únicamente para gestionar tu entrega</span>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
