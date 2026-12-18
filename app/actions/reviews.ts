"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ProductReview } from "@/types";
import { sendNewReviewAdminEmail } from "@/lib/email";
import { checkIsAdmin, requireAdmin } from "./auth";
import { recordAdminAuditLog } from "@/lib/audit-log";
import {
  detectSafeImageType,
  isTrustedSupabaseProductImageUrl,
} from "@/lib/image-validation";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";

function mapDbReview(row: Record<string, unknown>): ProductReview {
  const photos = Array.isArray(row.photo_urls)
    ? row.photo_urls.filter((u): u is string => typeof u === "string")
    : [];
  const productRel = row.products as { name?: unknown; slug?: unknown } | null | undefined;

  return {
    id: String(row.id),
    product_id: String(row.product_id),
    product_name:
      typeof productRel?.name === "string" ? productRel.name : undefined,
    product_slug:
      typeof productRel?.slug === "string" ? productRel.slug : undefined,
    order_id: row.order_id ? String(row.order_id) : undefined,
    order_code: row.order_code ? String(row.order_code) : undefined,
    user_id: row.user_id ? String(row.user_id) : undefined,
    customer_name: String(row.customer_name || "Cliente alyshop"),
    customer_email: row.customer_email ? String(row.customer_email) : undefined,
    rating: Math.min(5, Math.max(1, Number(row.rating) || 5)),
    comment: String(row.comment || ""),
    photo_urls: photos,
    is_verified_purchase: row.is_verified_purchase !== false,
    is_approved: row.is_approved !== false,
    admin_reply: row.admin_reply ? String(row.admin_reply) : undefined,
    replied_at: row.replied_at ? String(row.replied_at) : undefined,
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

async function recalculateProductRating(productId: string) {
  const supabase = createAdminClient();
  if (!supabase) return;

  try {
    const { data } = await supabase
      .from("product_reviews")
      .select("rating")
      .eq("product_id", productId)
      .eq("is_approved", true);

    if (!data) return;
    const count = data.length;
    const avg =
      count > 0
        ? Number(
            (
              data.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / count
            ).toFixed(2)
          )
        : 5.0;

    await supabase
      .from("products")
      .update({ rating_avg: avg, rating_count: count })
      .eq("id", productId);
  } catch {
    // Ignorar si la tabla aún no existe
  }
}

export async function getProductReviewsAction(
  productId: string
): Promise<{ reviews: ProductReview[]; avg: number; count: number }> {
  try {
    const supabase = createAdminClient() || (await createClient());
    if (!supabase) return { reviews: [], avg: 5.0, count: 0 };

    const { data, error } = await supabase
      .from("product_reviews")
      .select("*")
      .eq("product_id", productId)
      .eq("is_approved", true)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return { reviews: [], avg: 5.0, count: 0 };
    }

    const reviews = data.map((r) => mapDbReview(r as Record<string, unknown>));
    const count = reviews.length;
    const avg =
      count > 0
        ? Number(
            (reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1)
          )
        : 5.0;

    return { reviews, avg, count };
  } catch {
    return { reviews: [], avg: 5.0, count: 0 };
  }
}

interface MatchedOrder {
  id: string;
  code: string;
  status: string;
  customer_name: string;
}

async function findVerifiedBuyerOrder(
  userEmail: string,
  productId: string,
  productName?: string,
  manualOrderCode?: string
): Promise<{ matched: MatchedOrder | null; pendingMatch: boolean }> {
  const supabase = createAdminClient();
  if (!supabase) return { matched: null, pendingMatch: false };

  let query = supabase
    .from("orders")
    .select("id, code, status, customer_name, customer_email, order_items(product_id, product_name)")
    .order("created_at", { ascending: false })
    .limit(30);

  if (manualOrderCode && manualOrderCode.trim()) {
    query = query.eq("code", manualOrderCode.trim().toUpperCase());
  } else {
    query = query.eq("customer_email", userEmail);
  }

  const { data: orders } = await query;
  if (!orders || orders.length === 0) {
    return { matched: null, pendingMatch: false };
  }

  const validStatuses = new Set(["confirmado", "enviado", "entregado", "ajuste_anterior"]);
  let pendingMatch = false;

  for (const ord of orders) {
    const emailMatches =
      String(ord.customer_email || "").toLowerCase() === userEmail.toLowerCase();
    if (!emailMatches) continue;

    const items = Array.isArray(ord.order_items) ? ord.order_items : [];
    const containsProduct = items.some(
      (it: { product_id?: string | null; product_name?: string | null }) =>
        it.product_id === productId ||
        (productName &&
          String(it.product_name || "").trim().toLowerCase() ===
            productName.trim().toLowerCase())
    );

    if (!containsProduct) continue;

    if (validStatuses.has(String(ord.status))) {
      return {
        matched: {
          id: String(ord.id),
          code: String(ord.code),
          status: String(ord.status),
          customer_name: String(ord.customer_name || ""),
        },
        pendingMatch: false,
      };
    }

    if (ord.status === "pendiente") {
      pendingMatch = true;
    }
  }

  return { matched: null, pendingMatch };
}

export async function checkReviewEligibilityAction(
  productId: string,
  productName?: string
): Promise<{
  loggedIn: boolean;
  eligible: boolean;
  pendingOrder: boolean;
  alreadyReviewed: boolean;
  matchedOrderCode?: string;
  customerName?: string;
}> {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return { loggedIn: false, eligible: false, pendingOrder: false, alreadyReviewed: false };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return { loggedIn: false, eligible: false, pendingOrder: false, alreadyReviewed: false };
    }

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const savedProfile = (meta.alyshop_profile || {}) as { full_name?: string };
    const customerName =
      savedProfile.full_name ||
      (typeof meta.full_name === "string" ? meta.full_name : "") ||
      user.email.split("@")[0];

    const admin = createAdminClient();
    if (admin) {
      try {
        const { data: existing } = await admin
          .from("product_reviews")
          .select("id")
          .eq("product_id", productId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (existing) {
          return {
            loggedIn: true,
            eligible: false,
            pendingOrder: false,
            alreadyReviewed: true,
            customerName,
          };
        }
      } catch {
        // Ignorar si tabla aún no existe
      }
    }

    const { matched, pendingMatch } = await findVerifiedBuyerOrder(
      user.email,
      productId,
      productName
    );

    return {
      loggedIn: true,
      eligible: Boolean(matched),
      pendingOrder: !matched && pendingMatch,
      alreadyReviewed: false,
      matchedOrderCode: matched?.code,
      customerName: matched?.customer_name || customerName,
    };
  } catch {
    return { loggedIn: false, eligible: false, pendingOrder: false, alreadyReviewed: false };
  }
}

export async function uploadReviewPhotoAction(
  formData: FormData
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const supabaseUser = await createClient();
    if (!supabaseUser) {
      return { success: false, error: "Servicio no disponible." };
    }
    const {
      data: { user },
    } = await supabaseUser.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para subir fotos." };
    }

    const ip = await getRequestClientIp();
    const uploadAllowed = checkRateLimit(`review-upload:${user.id}:${ip}`, 12, 10 * 60 * 1000);
    if (!uploadAllowed) {
      return {
        success: false,
        error: "Subiste demasiadas fotos seguidas. Espera unos minutos e intenta de nuevo.",
      };
    }

    const file = formData.get("file") as File | null;
    if (!file) return { success: false, error: "No se seleccionó archivo." };

    if (file.size === 0 || file.size > 4 * 1024 * 1024) {
      return { success: false, error: "La imagen supera el máximo de 4 MB." };
    }

    const admin = createAdminClient();
    if (!admin) {
      return { success: false, error: "Almacenamiento no configurado." };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectSafeImageType(buffer);
    if (!detected) {
      return {
        success: false,
        error: "Archivo inválido. Solo se permiten imágenes reales JPG, PNG o WebP.",
      };
    }

    const filePath = `reviews/${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${detected.ext}`;

    const { data, error } = await admin.storage
      .from("products")
      .upload(filePath, buffer, {
        contentType: detected.mime,
        upsert: true,
      });

    if (error || !data) {
      return {
        success: false,
        error: "No se pudo guardar la foto en el servidor.",
      };
    }

    const {
      data: { publicUrl },
    } = admin.storage.from("products").getPublicUrl(data.path);

    return { success: true, url: publicUrl };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error subiendo imagen.",
    };
  }
}

export async function submitProductReviewAction({
  productId,
  productName,
  productSlug,
  rating,
  comment,
  photoUrls,
  manualOrderCode,
}: {
  productId: string;
  productName: string;
  productSlug?: string;
  rating: number;
  comment: string;
  photoUrls: string[];
  manualOrderCode?: string;
}): Promise<{ success: boolean; review?: ProductReview; error?: string }> {
  const cleanComment = comment.trim();
  if (cleanComment.length < 8) {
    return {
      success: false,
      error: "Cuéntanos un poco más en tu opinión (mínimo 8 caracteres).",
    };
  }
  const safeRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  const cleanPhotos = (photoUrls || [])
    .filter((u) => isTrustedSupabaseProductImageUrl(u))
    .slice(0, 4);

  const supabaseUser = await createClient();
  if (!supabaseUser) {
    return { success: false, error: "Supabase no configurado." };
  }

  const {
    data: { user },
  } = await supabaseUser.auth.getUser();

  if (user) {
    const ip = await getRequestClientIp();
    const reviewAllowed = checkRateLimit(`review-submit:${user.id}:${ip}`, 6, 10 * 60 * 1000);
    if (!reviewAllowed) {
      return {
        success: false,
        error: "Enviaste demasiadas reseñas seguidas. Intenta más tarde.",
      };
    }
  }

  if (!user || !user.email) {
    return {
      success: false,
      error: "Debes iniciar sesión con tu cuenta de Google para calificar.",
    };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { success: false, error: "Servicio administrativo no disponible." };
  }

  const { data: existing } = await admin
    .from("product_reviews")
    .select("id")
    .eq("product_id", productId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      error: "Ya publicaste una reseña verificada para este producto.",
    };
  }

  const { matched, pendingMatch } = await findVerifiedBuyerOrder(
    user.email,
    productId,
    productName,
    manualOrderCode
  );

  if (!matched) {
    return {
      success: false,
      error: pendingMatch
        ? "Tu pedido todavía está pendiente. Podrás dejar tu reseña apenas sea confirmado o entregado."
        : "Solo compradores verificados con este correo de Google que adquirieron este producto pueden publicar reseñas.",
    };
  }

  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const savedProfile = (meta.alyshop_profile || {}) as { full_name?: string };
  const customerName =
    matched.customer_name ||
    savedProfile.full_name ||
    (typeof meta.full_name === "string" ? meta.full_name : "") ||
    user.email.split("@")[0];

  const { data: inserted, error: insertError } = await admin
    .from("product_reviews")
    .insert({
      product_id: productId,
      order_id: matched.id,
      order_code: matched.code,
      user_id: user.id,
      customer_name: customerName,
      customer_email: user.email,
      rating: safeRating,
      comment: cleanComment,
      photo_urls: cleanPhotos,
      is_verified_purchase: true,
      is_approved: true,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    return {
      success: false,
      error:
        "No se pudo guardar la reseña: " +
        (insertError?.message || "Verifica la migración SQL en Supabase."),
    };
  }

  await recalculateProductRating(productId);

  await sendNewReviewAdminEmail({
    productName,
    productSlug,
    customerName,
    rating: safeRating,
    comment: cleanComment,
    orderCode: matched.code,
    photosCount: cleanPhotos.length,
  });

  if (productSlug) {
    revalidatePath(`/producto/${productSlug}`);
  }
  revalidatePath("/");
  revalidatePath("/admin/resenas");

  return {
    success: true,
    review: mapDbReview(inserted as Record<string, unknown>),
  };
}

export async function getAllAdminReviewsAction(): Promise<{
  reviews: ProductReview[];
  error?: string;
}> {
  await requireAdmin();
  try {
    const admin = createAdminClient();
    if (!admin) return { reviews: [] };

    const { data, error } = await admin
      .from("product_reviews")
      .select("*, products(name, slug)")
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) {
      return { reviews: [], error: error.message };
    }

    return {
      reviews: (data || []).map((r) => mapDbReview(r as Record<string, unknown>)),
    };
  } catch (err) {
    return {
      reviews: [],
      error: err instanceof Error ? err.message : "Error cargando reseñas",
    };
  }
}

export async function toggleReviewApprovalAction(
  reviewId: string,
  isApproved: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const { data: reviewRow, error } = await admin
    .from("product_reviews")
    .update({ is_approved: isApproved })
    .eq("id", reviewId)
    .select("product_id, customer_name, products(slug)")
    .single();

  if (error || !reviewRow) {
    return { success: false, error: error?.message || "Reseña no encontrada." };
  }

  await recalculateProductRating(String(reviewRow.product_id));
  await recordAdminAuditLog({
    action: isApproved ? "Aprobación de reseña" : "Ocultamiento de reseña",
    entity_type: "resena",
    entity_id: reviewId,
    details: `Reseña de ${String(reviewRow.customer_name || "cliente")} ${isApproved ? "aprobada" : "ocultada"}`,
  });

  const slug = (reviewRow.products as { slug?: string } | null)?.slug;
  if (slug) revalidatePath(`/producto/${slug}`);
  revalidatePath("/admin/resenas");
  revalidatePath("/");
  return { success: true };
}

export async function replyToReviewAction(
  reviewId: string,
  replyText: string
): Promise<{ success: boolean; repliedAt?: string; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const clean = replyText.trim();
  const repliedAt = clean ? new Date().toISOString() : null;

  const { data: updated, error } = await admin
    .from("product_reviews")
    .update({
      admin_reply: clean || null,
      replied_at: repliedAt,
    })
    .eq("id", reviewId)
    .select("customer_name, products(slug)")
    .single();

  if (error) {
    const needsSql = error.message?.includes("admin_reply");
    return {
      success: false,
      error: needsSql
        ? "Falta ejecutar supabase/migration_admin_suite.sql en Supabase para guardar respuestas."
        : error.message,
    };
  }

  await recordAdminAuditLog({
    action: clean ? "Respuesta a reseña" : "Respuesta eliminada en reseña",
    entity_type: "resena",
    entity_id: reviewId,
    details: `Reseña de ${String(updated?.customer_name || "cliente")}`,
  });

  const slug = (updated?.products as { slug?: string } | null)?.slug;
  if (slug) revalidatePath(`/producto/${slug}`);
  revalidatePath("/admin/resenas");
  return { success: true, repliedAt: repliedAt || undefined };
}

export async function deleteAdminReviewAction(
  reviewId: string
): Promise<{ success: boolean; error?: string }> {
  if (!(await checkIsAdmin())) {
    return { success: false, error: "Acceso no autorizado." };
  }
  const admin = createAdminClient();
  if (!admin) return { success: false, error: "Supabase no configurado." };

  const { data: existing } = await admin
    .from("product_reviews")
    .select("product_id, customer_name, products(slug)")
    .eq("id", reviewId)
    .maybeSingle();

  const { error } = await admin
    .from("product_reviews")
    .delete()
    .eq("id", reviewId);

  if (error) {
    return { success: false, error: error.message };
  }

  if (existing?.product_id) {
    await recalculateProductRating(String(existing.product_id));
  }

  await recordAdminAuditLog({
    action: "Eliminación de reseña",
    entity_type: "resena",
    entity_id: reviewId,
    details: `Se eliminó la reseña de ${String(existing?.customer_name || "cliente")}`,
  });

  const slug = (existing?.products as { slug?: string } | null)?.slug;
  if (slug) revalidatePath(`/producto/${slug}`);
  revalidatePath("/admin/resenas");
  revalidatePath("/");
  return { success: true };
}
