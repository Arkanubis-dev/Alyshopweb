"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Star,
  CheckCircle2,
  EyeOff,
  Eye,
  Trash2,
  MessageSquareReply,
  Camera,
  ExternalLink,
  Search,
  X,
  Loader2,
  Check,
  AlertCircle,
} from "lucide-react";
import { ProductReview } from "@/types";
import {
  deleteAdminReviewAction,
  replyToReviewAction,
  toggleReviewApprovalAction,
} from "@/app/actions/reviews";

interface ReviewsAdminViewProps {
  initialReviews: ProductReview[];
  errorMessage?: string;
}

export function ReviewsAdminView({
  initialReviews,
  errorMessage,
}: ReviewsAdminViewProps) {
  const [reviews, setReviews] = useState<ProductReview[]>(initialReviews);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "todas" | "aprobadas" | "ocultas" | "con_fotos" | "sin_respuesta"
  >("todas");

  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [savingReply, setSavingReply] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  const showToast = (text: string, type: "ok" | "error" = "ok") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const stats = useMemo(() => {
    const total = reviews.length;
    const approved = reviews.filter((r) => r.is_approved).length;
    const withPhotos = reviews.filter((r) => r.photo_urls.length > 0).length;
    const unanswered = reviews.filter((r) => !r.admin_reply).length;
    const avg =
      total > 0
        ? reviews.reduce((s, r) => s + r.rating, 0) / total
        : 5.0;
    return { total, approved, withPhotos, unanswered, avg };
  }, [reviews]);

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === "aprobadas" && !r.is_approved) return false;
      if (filter === "ocultas" && r.is_approved) return false;
      if (filter === "con_fotos" && r.photo_urls.length === 0) return false;
      if (filter === "sin_respuesta" && r.admin_reply) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const mName = r.customer_name.toLowerCase().includes(q);
        const mProd = (r.product_name || "").toLowerCase().includes(q);
        const mComment = r.comment.toLowerCase().includes(q);
        const mOrder = (r.order_code || "").toLowerCase().includes(q);
        if (!mName && !mProd && !mComment && !mOrder) return false;
      }
      return true;
    });
  }, [reviews, filter, search]);

  const handleToggleApproval = async (rev: ProductReview) => {
    setBusyId(rev.id);
    const next = !rev.is_approved;
    const res = await toggleReviewApprovalAction(rev.id, next);
    setBusyId(null);

    if (res.success) {
      setReviews((prev) =>
        prev.map((r) => (r.id === rev.id ? { ...r, is_approved: next } : r))
      );
      showToast(next ? "Reseña publicada en tienda" : "Reseña ocultada");
    } else {
      showToast(res.error || "No se pudo actualizar", "error");
    }
  };

  const handleSaveReply = async (reviewId: string) => {
    setSavingReply(true);
    const res = await replyToReviewAction(reviewId, replyDraft);
    setSavingReply(false);

    if (res.success) {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                admin_reply: replyDraft.trim() || undefined,
                replied_at: res.repliedAt,
              }
            : r
        )
      );
      setReplyTargetId(null);
      setReplyDraft("");
      showToast("Respuesta guardada correctamente");
    } else {
      showToast(res.error || "Error guardando respuesta", "error");
    }
  };

  const handleDelete = async (reviewId: string) => {
    setBusyId(reviewId);
    const res = await deleteAdminReviewAction(reviewId);
    setBusyId(null);

    if (res.success) {
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      showToast("Reseña eliminada");
    } else {
      showToast(res.error || "Error eliminando reseña", "error");
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-lg border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            toast.type === "ok"
              ? "bg-[#6D4BB8] text-white border-[#5837A3]"
              : "bg-rose-600 text-white border-rose-700"
          }`}
        >
          {toast.type === "ok" ? (
            <Check className="w-4 h-4 text-[#F472A8]" />
          ) : (
            <X className="w-4 h-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#F0E8F2]">
        <div>
          <h1 className="text-2xl font-black text-[#2E2A3B] tracking-tight">
            Moderación de Reseñas y Fotos
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590]">
            Aprueba u oculta reseñas verificadas, revisa fotos de compradores y publica respuestas oficiales.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-[#7A7590] block">
            Calificación Promedio
          </span>
          <strong className="text-2xl font-black text-[#6D4BB8]">
            {stats.avg.toFixed(1)} ★
          </strong>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-[#7A7590] block">
            Visibles en Tienda
          </span>
          <strong className="text-2xl font-black text-emerald-700">
            {stats.approved} / {stats.total}
          </strong>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-[#7A7590] block">
            Con Fotos Reales
          </span>
          <strong className="text-2xl font-black text-[#2E2A3B]">
            {stats.withPhotos}
          </strong>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-700 block">
            Sin Responder
          </span>
          <strong className="text-2xl font-black text-amber-600">
            {stats.unanswered}
          </strong>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#7A7590] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, producto, pedido..."
            className="w-full text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: "todas", label: `Todas (${reviews.length})` },
              { id: "sin_respuesta", label: `Sin responder (${stats.unanswered})` },
              { id: "con_fotos", label: `Con fotos (${stats.withPhotos})` },
              { id: "aprobadas", label: "Visibles" },
              { id: "ocultas", label: "Ocultas" },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setFilter(b.id)}
              className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                filter === b.id
                  ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                  : "bg-white text-[#7A7590] border-[#F0E8F2]"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="space-y-4">
        {filtered.map((rev) => (
          <div
            key={rev.id}
            className={`bg-white p-5 rounded-3xl border shadow-xs space-y-3 ${
              rev.is_approved
                ? "border-[#F0E8F2]"
                : "border-rose-200 bg-rose-50/30"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <strong className="text-sm text-[#2E2A3B]">
                    {rev.customer_name}
                  </strong>
                  {rev.is_verified_purchase && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Compra verificada {rev.order_code ? `(${rev.order_code})` : ""}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      rev.is_approved
                        ? "bg-[#EEEAFB] text-[#6D4BB8]"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {rev.is_approved ? "Visible" : "Oculta"}
                  </span>
                </div>

                {rev.product_name && (
                  <div className="flex items-center gap-2 text-xs text-[#6D4BB8] font-bold">
                    <span>Producto: {rev.product_name}</span>
                    {rev.product_slug && (
                      <Link
                        href={`/producto/${rev.product_slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-0.5 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1 pt-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        n <= rev.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-stone-300"
                      }`}
                    />
                  ))}
                  <span className="text-[11px] text-[#7A7590] ml-2">
                    {new Date(rev.created_at).toLocaleDateString("es-CO")}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => handleToggleApproval(rev)}
                  className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    rev.is_approved
                      ? "bg-amber-50 text-amber-800 hover:bg-amber-100"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {rev.is_approved ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Ocultar</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Aprobar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReplyTargetId(rev.id);
                    setReplyDraft(rev.admin_reply || "");
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#EEEAFB] text-[#6D4BB8] hover:bg-[#E1D8F7] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquareReply className="w-3.5 h-3.5" />
                  <span>{rev.admin_reply ? "Editar resp." : "Responder"}</span>
                </button>

                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => handleDelete(rev.id)}
                  className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white cursor-pointer"
                  title="Eliminar reseña"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#2E2A3B] leading-relaxed">
              {rev.comment}
            </p>

            {rev.photo_urls.length > 0 && (
              <div className="flex flex-wrap gap-2 items-center">
                <Camera className="w-3.5 h-3.5 text-[#7A7590]" />
                {rev.photo_urls.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxUrl(url)}
                    className="w-16 h-16 rounded-xl overflow-hidden border border-[#E6DCEB] cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Foto ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {rev.admin_reply && replyTargetId !== rev.id && (
              <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#E6DCEB] text-xs space-y-1">
                <span className="font-extrabold text-[#6D4BB8] block">
                  Tu respuesta oficial:
                </span>
                <p className="text-[#2E2A3B]">{rev.admin_reply}</p>
              </div>
            )}

            {replyTargetId === rev.id && (
              <div className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#E0D4F0] space-y-2 text-xs">
                <textarea
                  rows={2}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Escribe una respuesta cordial a nombre de alyshop..."
                  className="w-full p-2.5 rounded-xl bg-white border border-[#E6DCEB] focus:outline-none focus:border-[#6D4BB8]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReplyTargetId(null)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#E6DCEB] font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={savingReply}
                    onClick={() => handleSaveReply(rev.id)}
                    className="px-4 py-1.5 rounded-xl bg-[#6D4BB8] text-white font-bold inline-flex items-center gap-1"
                  >
                    {savingReply && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Guardar respuesta</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white p-10 rounded-3xl border border-[#F0E8F2] text-center text-xs text-[#7A7590]">
            No hay reseñas con este filtro.
          </div>
        )}
      </div>

      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Foto ampliada"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
