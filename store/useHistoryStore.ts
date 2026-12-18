"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { Product } from "@/types";

interface HistoryState {
  recentProducts: Product[];
  categoryHits: Record<string, number>;
  hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  recordView: (product: Product) => void;
  clearHistory: () => void;
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set, get) => ({
      recentProducts: [],
      categoryHits: {},
      hasHydrated: false,
      setHasHydrated: (state) => set({ hasHydrated: state }),

      recordView: (product) => {
        if (!product?.id) return;
        const { recentProducts, categoryHits } = get();
        const filtered = recentProducts.filter((p) => p.id !== product.id);
        const nextRecent = [product, ...filtered].slice(0, 12);

        const nextHits = { ...categoryHits };
        if (product.category_id) {
          nextHits[product.category_id] = (nextHits[product.category_id] || 0) + 1;
        }

        set({ recentProducts: nextRecent, categoryHits: nextHits });
      },

      clearHistory: () => set({ recentProducts: [], categoryHits: {} }),
    }),
    {
      name: "alyshop-history",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
