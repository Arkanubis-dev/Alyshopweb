"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Returns true exclusively when running inside the Alyshop Android WebView wrapper
 * (`AlyshopAndroid` User-Agent token), staying false during SSR and web browsers.
 */
export function useIsAndroidApp(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () =>
      typeof navigator !== "undefined" &&
      navigator.userAgent.includes("AlyshopAndroid"),
    () => false
  );
}
