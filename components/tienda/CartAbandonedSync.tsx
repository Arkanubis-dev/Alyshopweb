"use client";

import { useEffect, useRef } from "react";
import { useCartStore } from "@/store/useCartStore";

export function CartAbandonedSync() {
  const items = useCartStore((s) => s.items);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const hasHydrated = useCartStore((s) => s.hasHydrated);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (!hasHydrated) return;

    // Evitar sincronizar de inmediato al hidratar si no hubo interacción todavía, aunque
    // sincronizar tras breve espera mantiene actualizado el estado real cuando ya hay sesión
    const delay = isFirstRender.current ? 3500 : 2000;
    isFirstRender.current = false;

    const timer = setTimeout(() => {
      const payload = {
        items: items.map((i) => ({
          product_id: i.product.id,
          name: i.product.name,
          slug: i.product.slug,
          price: i.product.price,
          quantity: i.quantity,
          image_url: i.product.images[0]?.url,
        })),
        subtotal: getSubtotal(),
      };

      fetch("/api/cart/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }, delay);

    return () => clearTimeout(timer);
  }, [items, hasHydrated, getSubtotal]);

  return null;
}
