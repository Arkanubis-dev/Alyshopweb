"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { CartItem, Coupon, Product } from "@/types";
import { calculateCouponDiscount } from "@/lib/promotions";

interface CartState {
  items: CartItem[];
  appliedCoupon: Coupon | null;
  hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  addItem: (product: Product, quantity?: number) => boolean;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  applyCoupon: (coupon: Coupon) => void;
  clearCoupon: () => void;
  getTotalItems: () => number;
  getSubtotal: () => number;
  getDiscountAmount: () => number;
  getFinalSubtotal: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      appliedCoupon: null,
      hasHydrated: false,
      setHasHydrated: (state) => set({ hasHydrated: state }),

      addItem: (product, quantity = 1) => {
        const { items } = get();
        const existingIndex = items.findIndex((item) => item.product.id === product.id);

        if (existingIndex > -1) {
          const currentQty = items[existingIndex].quantity;
          const newQty = currentQty + quantity;

          if (newQty > product.stock) {
            return false;
          }

          const updated = [...items];
          updated[existingIndex] = {
            ...updated[existingIndex],
            product,
            quantity: newQty,
          };
          set({ items: updated });
          return true;
        } else {
          if (quantity > product.stock) {
            return false;
          }
          set({ items: [...items, { product, quantity }] });
          return true;
        }
      },

      removeItem: (productId) => {
        const nextItems = get().items.filter((item) => item.product.id !== productId);
        set({
          items: nextItems,
          appliedCoupon: nextItems.length === 0 ? null : get().appliedCoupon,
        });
      },

      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId);
          return;
        }

        const items = get().items.map((item) => {
          if (item.product.id === productId) {
            const safeQty = Math.min(quantity, item.product.stock);
            return { ...item, quantity: safeQty };
          }
          return item;
        });

        set({ items });
      },

      clearCart: () => {
        set({ items: [], appliedCoupon: null });
      },

      applyCoupon: (coupon) => {
        set({ appliedCoupon: coupon });
      },

      clearCoupon: () => {
        set({ appliedCoupon: null });
      },

      getTotalItems: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },

      getSubtotal: () => {
        return get().items.reduce(
          (total, item) => total + item.product.price * item.quantity,
          0
        );
      },

      getDiscountAmount: () => {
        const { appliedCoupon } = get();
        if (!appliedCoupon) return 0;
        const subtotal = get().getSubtotal();
        if (
          appliedCoupon.min_order_amount &&
          subtotal < appliedCoupon.min_order_amount
        ) {
          return 0;
        }
        return calculateCouponDiscount(appliedCoupon, subtotal);
      },

      getFinalSubtotal: () => {
        const subtotal = get().getSubtotal();
        const discount = get().getDiscountAmount();
        return Math.max(0, subtotal - discount);
      },
    }),
    {
      name: "alyshop-cart",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
