import { Coupon } from "@/types";

export const FREE_SHIPPING_THRESHOLD = 90000;

export interface FreeShippingProgress {
  threshold: number;
  currentAmount: number;
  remaining: number;
  percent: number;
  qualified: boolean;
}

export function getFreeShippingProgress(
  amountAfterDiscount: number,
  threshold: number = FREE_SHIPPING_THRESHOLD
): FreeShippingProgress {
  const safeAmount = Math.max(0, Number(amountAfterDiscount) || 0);
  const remaining = Math.max(0, threshold - safeAmount);
  const percent =
    threshold > 0 ? Math.min(100, Math.round((safeAmount / threshold) * 100)) : 100;

  return {
    threshold,
    currentAmount: safeAmount,
    remaining,
    percent,
    qualified: safeAmount >= threshold,
  };
}

export function calculateCouponDiscount(
  coupon: Pick<
    Coupon,
    "discount_type" | "discount_value" | "max_discount_amount"
  >,
  subtotal: number
): number {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (safeSubtotal <= 0) return 0;

  if (
    coupon.discount_type === "free_shipping" ||
    coupon.discount_type === "wallet_credit"
  ) {
    return 0;
  }

  let discount =
    coupon.discount_type === "percent"
      ? Math.round((safeSubtotal * coupon.discount_value) / 100)
      : Math.round(coupon.discount_value);

  if (
    coupon.discount_type === "percent" &&
    coupon.max_discount_amount &&
    coupon.max_discount_amount > 0
  ) {
    discount = Math.min(discount, Math.round(coupon.max_discount_amount));
  }

  return Math.max(0, Math.min(safeSubtotal, discount));
}
