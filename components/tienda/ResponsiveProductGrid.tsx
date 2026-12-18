"use client";

import type { ReactNode } from "react";
import { useIsAndroidApp } from "@/hooks/useIsAndroidApp";

interface ResponsiveProductGridProps {
  children: ReactNode;
  webGridClassName?: string;
  className?: string;
}

/**
 * Renders 1 full-width large product card per row exclusively inside the Android app,
 * keeping the existing multi-column grid on web desktop and mobile browsers.
 */
export function ResponsiveProductGrid({
  children,
  webGridClassName = "grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5",
  className = "",
}: ResponsiveProductGridProps) {
  const isAndroidApp = useIsAndroidApp();

  return (
    <div
      className={`grid ${
        isAndroidApp ? "grid-cols-1 gap-4" : webGridClassName
      } ${className}`.trim()}
    >
      {children}
    </div>
  );
}
