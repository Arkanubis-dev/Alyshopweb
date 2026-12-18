"use client";

import { useEffect, useState } from "react";
import {
  Star,
  Camera,
  CheckCircle2,
  Loader2,
  AlertCircle,
  X,
  MessageSquarePlus,
  ShieldCheck,
} from "lucide-react";
import { ProductReview } from "@/types";
import {
  checkReviewEligibilityAction,
  getProductReviewsAction,
  submitProductReviewAction,
  uploadReviewPhotoAction,
} from "@/app/actions/reviews";
import { compressAndResizeImage } from "@/lib/image-compress";
import { GoogleLoginButton } from "./GoogleLoginButton";

interface ProductReviewsSectionProps {
  productId: string;
  productName: string;
  productSlug: string;
  initialAvg: number;
  initialCount: number;
}

export function ProductReviewsSection({
  productId,
  productName,
  productSlug,
  initialAvg,
  initialCount,
}: ProductReviewsSectionProps) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [avg, setAvg] = useState<number>(initialAvg || 5.0);
  const [count, setCount] = useState<number>(initialCount || 0);
  const [loading, setLoading] = useState(true);

  const [eligibility, setEligibility] = useState<{
    loggedIn: boolean;
    eligible: boolean;
    pendingOrder: boolean;
    alreadyReviewed: boolean;
    matchedOrderCode?: string;
    customerName?: string;
  } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [manualOrderCode, setManualOrderCode] = useState("");
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [revRes, eligRes] = await Promise.all([
        getProductReviewsAction(productId),
        checkReviewEligibilityAction(productId, productName),
      ]);
      if (!active) return;
      setReviews(revRes.reviews);
      if (revRes.count > 0) {
        setAvg(revRes.avg);
        setCount(revRes.count);
      }
      setEligibility(eligRes);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [productId, productName]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (photoUrls.length + files.length > 4) {
      setError("Puedes subir máximo 4 fotos por reseña.");
      return;
    }

    setUploadingPhoto(true);
    setError(null);

    for (const file of files) {
      try {
        const compressed = await compressAndResizeImage(file, 900, 900, 0.8);
        const fd = new FormData();
        fd.append("file", compressed.file);
        const uploadRes = await uploadReviewPhotoAction(fd);
        if (uploadRes.success && uploadRes.url) {
          setPhotoUrls((prev) => [...prev, uploadRes.url!]);
        } else {
          setError(uploadRes.error || "No se pudo subir una de las fotos.");
        }
      } catch {
        setError("Error procesando la imagen seleccionada.");
      }
    }

    setUploadingPhoto(false);
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await submitProductReviewAction({
      productId,
      productName,
      productSlug,
      rating,
      comment,
      photoUrls,
      manualOrderCode: manualOrderCode.trim() || undefined,
    });

    if (res.success && res.review) {
      const nextReviews = [res.review, ...reviews];
      const nextCount = nextReviews.length;
      const nextAvg = Number(
        (
          nextReviews.reduce((acc, r) => acc + r.rating, 0) / nextCount
        ).toFixed(1)
      );
      setReviews(nextReviews);
      setCount(nextCount);
      setAvg(nextAvg);
      setShowForm(false);
      setComment("");
      setPhotoUrls([]);
      setSuccessMsg("¡Gracias! Tu reseña y fotos quedaron publicadas.");
      setEligibility((prev) =>
        prev ? { ...prev, eligible: false, alreadyReviewed: true } : prev
      );
    } else {
      setError(res.error || "No pudimos publicar tu reseña.");
    }
    setSubmitting(false);
  };

  const allBuyerPhotos = reviews.flatMap((r) => r.photo_urls || []);

  return (
    <section className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs p-5 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F0E8F2]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2E2A3B]">
              Reseñas y fotos de compradores
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verificadas</span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <div className="flex items-center gap-0.5 text-[#F59E0B]">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-4 h-4 ${
                    s <= Math.round(avg)
                      ? "fill-[#F59E0B] text-[#F59E0B]"
                      : "text-stone-300"
                  }`}
                />
              ))}
            </div>
            <span className="font-extrabold text-[#2E2A3B]">{avg.toFixed(1)}</span>
            <span className="text-xs text-[#7A7590]">
              ({count} {count === 1 ? "opinión" : "opiniones"})
            </span>
          </div>
        </div>

        {/* Botón o estado de elegibilidad */}
        <div>
          {eligibility?.alreadyReviewed ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs font-bold text-[#6D4BB8]">
              <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              <span>Ya calificaste este producto</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#31104C] hover:bg-[#46186C] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>{showForm ? "Cerrar formulario" : "Escribir reseña con fotos"}</span>
            </button>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Formulario para comprador verificado */}
      {showForm && (
        <div className="p-4 sm:p-6 rounded-2xl bg-[#FAF5FB] border border-[#E4D5E8] space-y-4">
          {!eligibility?.loggedIn ? (
            <div className="space-y-3 text-center max-w-md mx-auto py-2">
              <p className="text-xs sm:text-sm font-semibold text-[#2E2A3B]">
                Inicia sesión con el mismo correo de Google con el que hiciste tu pedido para validar tu compra y subir fotos.
              </p>
              <GoogleLoginButton
                nextPath={`/producto/${productSlug}`}
                label="Continuar con Google para opinar"
              />
            </div>
          ) : !eligibility.eligible ? (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-[#2E2A3B] font-medium">
                {eligibility.pendingOrder
                  ? "Tienes un pedido pendiente con este producto. Podrás subir tu reseña apenas confirmemos o entreguemos tu pedido."
                  : "Solo clientes que ya adquirieron este producto pueden publicar una reseña verificada. Si compraste con un código manual reciente (ej: ALY-0015), ingrésalo abajo:"}
              </p>

              {!eligibility.pendingOrder && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={manualOrderCode}
                    onChange={(e) => setManualOrderCode(e.target.value.toUpperCase())}
                    placeholder="Código de pedido (ej: ALY-0015)"
                    className="px-3 py-2 text-xs rounded-xl bg-white border border-[#F0E8F2] uppercase font-semibold"
                  />
                  <span className="text-[11px] text-[#7A7590]">
                    Puedes completar la reseña abajo si ese pedido tiene tu mismo correo.
                  </span>
                </div>
              )}
            </div>
          ) : null}

          {eligibility?.loggedIn && (eligibility.eligible || manualOrderCode.trim().length > 0) && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {eligibility.matchedOrderCode && (
                <div className="text-xs text-[#059669] font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Compra verificada en pedido {eligibility.matchedOrderCode}</span>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Selector de estrellas */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#2E2A3B]">
                  Tu calificación *
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                      aria-label={`${star} estrellas`}
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= rating
                            ? "fill-[#F59E0B] text-[#F59E0B]"
                            : "text-stone-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Comentario */}
              <div className="space-y-1">
                <label htmlFor="review_comment" className="text-xs font-bold text-[#2E2A3B]">
                  ¿Qué te pareció el producto? *
                </label>
                <textarea
                  id="review_comment"
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Cuéntanos sobre la calidad, tamaño, empaque y entrega..."
                  className="w-full text-xs sm:text-sm p-3 rounded-xl bg-white border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
                />
              </div>

              {/* Fotos reales */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#2E2A3B] block">
                  Fotos reales (opcional, hasta 4)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {photoUrls.map((url, idx) => (
                    <div
                      key={idx}
                      className="relative w-18 h-18 rounded-xl overflow-hidden border border-[#F0E8F2] bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Foto reseña ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {photoUrls.length < 4 && (
                    <label className="w-18 h-18 rounded-xl border-2 border-dashed border-[#D8B4FE] bg-white hover:bg-[#FCE4EF]/30 flex flex-col items-center justify-center gap-1 text-[#6D4BB8] cursor-pointer">
                      {uploadingPhoto ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <Camera className="w-5 h-5" />
                          <span className="text-[10px] font-bold">Subir</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingPhoto}
                        onChange={handlePhotoSelect}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="px-6 py-3 rounded-xl bg-[#F472A8] hover:bg-[#E35E96] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-70 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Publicar reseña verificada</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Galería rápida de fotos de compradores */}
      {allBuyerPhotos.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#6D4BB8]">
            Fotos de compradores ({allBuyerPhotos.length})
          </h3>
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {allBuyerPhotos.map((url, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setLightboxUrl(url)}
                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#F0E8F2] shrink-0 hover:opacity-90 cursor-pointer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt="Foto de cliente"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lista de reseñas */}
      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#7A7590]">
          <Loader2 className="w-4 h-4 animate-spin text-[#F472A8]" />
          <span>Cargando reseñas...</span>
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-xs sm:text-sm text-[#7A7590] py-2">
          Aún no hay reseñas escritas para este producto. ¡Cuando recibas tu pedido podrás ser el primero en opinar y subir fotos!
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#2E2A3B]">
                    {rev.customer_name}
                  </span>
                  {rev.is_verified_purchase && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Compra verificada</span>
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#7A7590]">
                  {new Date(rev.created_at).toLocaleDateString("es-CO")}
                </span>
              </div>

              <div className="flex items-center gap-0.5 text-[#F59E0B]">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${
                      s <= rev.rating
                        ? "fill-[#F59E0B] text-[#F59E0B]"
                        : "text-stone-300"
                    }`}
                  />
                ))}
              </div>

              <p className="text-xs sm:text-sm text-[#2E2A3B] leading-relaxed">
                {rev.comment}
              </p>

              {rev.photo_urls && rev.photo_urls.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {rev.photo_urls.map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLightboxUrl(url)}
                      className="w-16 h-16 rounded-xl overflow-hidden border border-[#E4D5E8] bg-white cursor-pointer"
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

              {rev.admin_reply && (
                <div className="mt-2 p-3 rounded-xl bg-white border border-[#E6DCEB] space-y-1">
                  <span className="text-[11px] font-extrabold text-[#6D4BB8] block">
                    Respuesta de alyshop
                  </span>
                  <p className="text-xs text-[#2E2A3B] leading-relaxed">
                    {rev.admin_reply}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox simple para ampliar fotos */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Foto ampliada de comprador"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </section>
  );
}
