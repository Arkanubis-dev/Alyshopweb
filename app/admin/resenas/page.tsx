import type { Metadata } from "next";
import { getAllAdminReviewsAction } from "@/app/actions/reviews";
import { ReviewsAdminView } from "@/components/admin/ReviewsAdminView";

export const metadata: Metadata = {
  title: "Reseñas de Clientes | Admin alyshop",
  description: "Modera opiniones verificadas, fotos reales y respuestas oficiales.",
};

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const { reviews, error } = await getAllAdminReviewsAction();
  return <ReviewsAdminView initialReviews={reviews} errorMessage={error} />;
}
