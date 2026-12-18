"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  CreditCard,
  Mail,
  Phone,
  MapPin,
  Save,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  ExternalLink,
  Bell,
  Trash2,
  Wallet,
  Sparkles,
} from "lucide-react";
import {
  CustomerAccountState,
  deleteCustomerAccountAction,
  getCurrentCustomerProfileAction,
  saveCustomerProfileAction,
} from "@/app/actions/customer-profile";
import { getMyWalletAction, redeemStoreCodeAction } from "@/app/actions/wallet";
import { useCartStore } from "@/store/useCartStore";
import { UserWalletState } from "@/types";
import { signOutCustomer } from "@/lib/customer-auth";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { formatCOP } from "@/lib/utils";

export function CustomerProfileView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const authError = searchParams.get("auth_error");

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<CustomerAccountState | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bogotá");
  const [neighborhood, setNeighborhood] = useState("");
  const [address, setAddress] = useState("");
  const [indications, setIndications] = useState("");
  const [wallet, setWallet] = useState<UserWalletState>({
    balance: 0,
    transactions: [],
  });
  const [walletCode, setWalletCode] = useState("");
  const [redeemingWallet, setRedeemingWallet] = useState(false);
  const [walletMsg, setWalletMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [state, walletRes] = await Promise.all([
        getCurrentCustomerProfileAction(),
        getMyWalletAction(),
      ]);
      if (!active) return;
      setAccount(state);
      if (walletRes.authenticated) {
        setWallet(walletRes.wallet);
      }
      if (state.profile) {
        setFullName(state.profile.full_name || "");
        setIdNumber(state.profile.id_number || "");
        setPhone(state.profile.phone || "");
        setCity(state.profile.city || "Bogotá");
        setNeighborhood(state.profile.neighborhood || "");
        setAddress(state.profile.address || "");
        setIndications(state.profile.indications || "");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await saveCustomerProfileAction({
      full_name: fullName,
      id_number: idNumber,
      phone,
      city,
      neighborhood,
      address,
      indications,
    });

    if (res.success && res.profile) {
      setAccount((prev) =>
        prev ? { ...prev, profile: res.profile || prev.profile } : prev
      );
      setFeedback({
        type: "ok",
        text: "¡Datos guardados! Se completarán automáticamente en tu próxima compra.",
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "No se pudo guardar el perfil.",
      });
    }
    setSaving(false);
  };

  const applyCouponToCart = useCartStore((s) => s.applyCoupon);

  const handleRedeemWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletCode.trim()) return;
    setRedeemingWallet(true);
    setWalletMsg(null);

    const res = await redeemStoreCodeAction(walletCode);
    if (res.success && res.kind === "wallet") {
      const refreshed = await getMyWalletAction();
      if (refreshed.authenticated) {
        setWallet(refreshed.wallet);
      }
      setWalletCode("");
      setWalletMsg({
        type: "ok",
        text: `¡Listo! Acreditamos ${formatCOP(res.amountCredited || 0)} a tu Monedero Virtual. Ya puedes usarlo en tus compras.`,
      });
    } else if (res.success && res.kind === "cart_coupon" && res.coupon) {
      applyCouponToCart(res.coupon);
      setWalletCode("");
      const desc =
        res.coupon.discount_type === "free_shipping"
          ? "Envío GRATIS"
          : res.coupon.discount_type === "percent"
            ? `${res.coupon.discount_value}% de descuento`
            : `${formatCOP(res.coupon.discount_value)} de descuento`;
      setWalletMsg({
        type: "ok",
        text: `¡Cupón ${res.coupon.code} (${desc}) activado para tu compra! Ve al carrito o checkout para usarlo.`,
      });
    } else {
      setWalletMsg({
        type: "error",
        text: res.error || "No pudimos redimir este código.",
      });
    }
    setRedeemingWallet(false);
  };

  const handleLogout = async () => {
    await signOutCustomer();
    setAccount({ authenticated: false, profile: null, orders: [] });
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError(null);
    const res = await deleteCustomerAccountAction();
    if (res.success) {
      setConfirmDelete(false);
      setAccount({ authenticated: false, profile: null, orders: [] });
      router.refresh();
    } else {
      setDeleteError(res.error || "No se pudo eliminar tu cuenta.");
    }
    setDeleting(false);
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3 text-[#7A7590]">
        <Loader2 className="w-8 h-8 animate-spin text-[#F472A8]" />
        <p className="text-sm font-medium">Cargando tu cuenta...</p>
      </div>
    );
  }

  if (!account?.authenticated || !account.profile) {
    return (
      <div className="max-w-md mx-auto px-4 py-10 sm:py-16">
        <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FCE4EF] to-[#EEEAFB] flex items-center justify-center mx-auto text-[#6D4BB8]">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#2E2A3B]">
              Tu cuenta en alyshop
            </h1>
            <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
              Inicia sesión con tu cuenta de Google para guardar tu dirección, ver tus pedidos y redimir códigos o bonos en tu <strong>Monedero Virtual</strong>.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>No se pudo completar el inicio de sesión con Google. Inténtalo de nuevo.</span>
            </div>
          )}

          <GoogleLoginButton nextPath="/mi-cuenta" label="Iniciar sesión con Google" />

          <div className="pt-2 border-t border-[#FAF5FC]">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D4BB8] hover:text-[#F472A8]"
            >
              <span>Seguir viendo productos sin iniciar sesión</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const profile = account.profile;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* Cabecera de cuenta */}
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.full_name || "Cliente"}
              className="w-13 h-13 rounded-full object-cover border-2 border-[#FCE4EF] shrink-0"
            />
          ) : (
            <div className="w-13 h-13 rounded-full bg-[#FCE4EF] text-[#6D4BB8] font-bold text-lg flex items-center justify-center shrink-0">
              {(profile.full_name || profile.email || "A").charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-[#2E2A3B] truncate">
              {profile.full_name || "Mi Perfil"}
            </h1>
            <p className="text-xs text-[#7A7590] flex items-center gap-1.5 truncate">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate">{profile.email}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#F0E8F2] hover:border-red-200 hover:bg-red-50 text-xs font-semibold text-[#7A7590] hover:text-red-600 transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>

      {/* Control rápido de notificaciones dentro de la APK Android */}
      {typeof window !== "undefined" && window.AlyshopNative?.requestNotificationPermission && (
        <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FCE4EF] text-[#F472A8] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#2E2A3B]">Avisos de promociones en tu celular</p>
              <p className="text-xs text-[#7A7590]">
                {window.AlyshopNative.areNotificationsEnabled?.()
                  ? "Notificaciones activadas en este dispositivo."
                  : "Activa las notificaciones para recibir ofertas exclusivas."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.AlyshopNative?.requestNotificationPermission?.()}
            className="px-4 py-2 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            {window.AlyshopNative.areNotificationsEnabled?.()
              ? "Verificar permisos"
              : "Activar notificaciones"}
          </button>
        </div>
      )}

      {/* Monedero Virtual y Redención de Códigos */}
      <div className="bg-gradient-to-br from-[#FAF5FB] via-white to-[#FFF5FA] rounded-3xl border border-[#E6DCEB] shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#6D4BB8] text-white flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6 text-[#F472A8]" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D4BB8] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#F472A8]" />
                Monedero Virtual alyshop
              </span>
              <p className="text-2xl font-black text-[#2E2A3B]">
                {formatCOP(wallet.balance)}
              </p>
            </div>
          </div>

          <form
            onSubmit={handleRedeemWallet}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto sm:min-w-[330px]"
          >
            <input
              type="text"
              value={walletCode}
              onChange={(e) => {
                setWalletCode(e.target.value.toUpperCase());
                if (walletMsg) setWalletMsg(null);
              }}
              placeholder="Redimir código o cupón de billetera"
              className="flex-1 text-xs sm:text-sm px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DCEB] uppercase font-bold focus:outline-none focus:border-[#6D4BB8]"
            />
            <button
              type="submit"
              disabled={redeemingWallet || !walletCode.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-extrabold disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {redeemingWallet && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>Redimir código</span>
            </button>
          </form>
        </div>

        {walletMsg && (
          <div
            className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
              walletMsg.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {walletMsg.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{walletMsg.text}</span>
          </div>
        )}

        {wallet.transactions.length > 0 && (
          <div className="pt-3 border-t border-[#F0E8F2] space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A7590] block">
              Movimientos recientes de tu billetera
            </span>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {wallet.transactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-white border border-[#F0E8F2]"
                >
                  <span className="text-[#2E2A3B] font-medium truncate">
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
      </div>

      {/* Formulario de datos personales y entrega */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-8 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#F0E8F2]">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#2E2A3B]">
              Mis datos personales y de entrega
            </h2>
            <p className="text-xs text-[#7A7590]">
              Modifica tus datos cuando quieras; se usarán automáticamente en tus compras.
            </p>
          </div>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="profile_name" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#6D4BB8]" />
              <span>Nombre completo *</span>
            </label>
            <input
              id="profile_name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ej: Carolina Gómez"
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="profile_id" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#6D4BB8]" />
              <span>Cédula / Documento *</span>
            </label>
            <input
              id="profile_id"
              type="text"
              required
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="Ej: 1020789456"
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="profile_email" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#6D4BB8]" />
              <span>Correo vinculado (Google)</span>
            </label>
            <input
              id="profile_email"
              type="email"
              readOnly
              value={profile.email}
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#F4EFF7] border border-[#F0E8F2] text-[#7A7590] cursor-not-allowed"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="profile_phone" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#25D366]" />
              <span>Celular (WhatsApp) *</span>
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-xs text-[#7A7590] font-semibold">+57</span>
              <input
                id="profile_phone"
                type="tel"
                maxLength={10}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="3001234567"
                className="w-full text-xs sm:text-sm pl-11 pr-3 py-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="profile_city" className="text-xs font-semibold text-[#2E2A3B]">
              Ciudad / Municipio *
            </label>
            <input
              id="profile_city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ej: Bogotá"
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="profile_neighborhood" className="text-xs font-semibold text-[#2E2A3B]">
              Barrio *
            </label>
            <input
              id="profile_neighborhood"
              type="text"
              required
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder="Ej: Chapinero"
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="profile_address" className="text-xs font-semibold text-[#2E2A3B] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#F472A8]" />
              <span>Dirección de entrega *</span>
            </label>
            <input
              id="profile_address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ej: Calle 10 # 5-20"
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="profile_indications" className="text-xs font-semibold text-[#2E2A3B]">
              Indicaciones adicionales (opcional)
            </label>
            <input
              id="profile_indications"
              type="text"
              value={indications}
              onChange={(e) => setIndications(e.target.value)}
              placeholder="Apto, torre, casa, portería..."
              className="w-full text-xs sm:text-sm p-3 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#F472A8] hover:bg-[#E35E96] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 disabled:opacity-70 cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Guardando datos...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Guardar datos de mi perfil</span>
            </>
          )}
        </button>
      </form>

      {/* Historial de pedidos del usuario */}
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#F0E8F2]">
          <ShoppingBag className="w-4 h-4 text-[#6D4BB8]" />
          <h2 className="text-base font-extrabold text-[#2E2A3B]">Mis pedidos recientes</h2>
        </div>

        {account.orders.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#7A7590]">
            Aún no tienes pedidos registrados con este correo.
          </p>
        ) : (
          <div className="space-y-2.5">
            {account.orders.map((ord) => (
              <Link
                key={ord.id}
                href={`/pedido/${ord.code}?token=${ord.public_token}`}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF5FB] hover:bg-[#FCE4EF]/30 border border-[#F0E8F2] transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#6D4BB8]">{ord.code}</p>
                  <p className="text-[11px] text-[#7A7590]">
                    {new Date(ord.created_at).toLocaleDateString("es-CO")} ·{" "}
                    <span className="capitalize font-medium text-[#2E2A3B]">{ord.status}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#2E2A3B]">
                    {formatCOP(ord.total)}
                  </span>
                  <ExternalLink className="w-4 h-4 text-[#7A7590]" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Privacidad y eliminación de cuenta */}
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#F0E8F2]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#6D4BB8]" />
            <h2 className="text-base font-extrabold text-[#2E2A3B]">
              Privacidad y eliminación de cuenta
            </h2>
          </div>
          <Link
            href="/privacidad"
            className="text-xs font-bold text-[#6D4BB8] hover:text-[#F472A8] transition-colors"
          >
            Ver Política de Privacidad →
          </Link>
        </div>

        <p className="text-xs sm:text-sm text-[#7A7590] leading-relaxed">
          Si ya no deseas conservar tu cuenta ni tus datos de perfil guardados en alyshop, puedes eliminarlos de forma permanente en cualquier momento.
        </p>

        {deleteError && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{deleteError}</span>
          </div>
        )}

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setConfirmDelete(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Eliminar mi cuenta y datos</span>
          </button>
        ) : (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3">
            <p className="text-xs font-bold text-red-800">
              ¿Confirmas que quieres eliminar tu cuenta de alyshop de forma permanente? Se borrará tu perfil guardado y tus tokens de notificaciones.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors disabled:opacity-70 cursor-pointer"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Sí, eliminar definitivamente</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-[#2E2A3B] hover:bg-stone-50 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
