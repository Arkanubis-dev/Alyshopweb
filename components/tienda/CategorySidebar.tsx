import type { ComponentType } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Home,
  UtensilsCrossed,
  Shirt,
  Sparkles,
  Headphones,
  Gamepad2,
  BookOpen,
  Dumbbell,
  PawPrint,
  Grid,
  ChevronRight,
} from "lucide-react";
import { Category } from "@/types";

import { PerfumeIcon } from "./PerfumeIcon";
import { getCustomCategoryIcon, NAV_ICONS } from "@/lib/category-icons";

interface CategorySidebarProps {
  categories: Category[];
  activeSlug?: string;
}

const ICON_MAP: Record<string, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  Home,
  UtensilsCrossed,
  Shirt,
  Sparkles,
  Headphones,
  Gamepad2,
  BookOpen,
  Dumbbell,
  PawPrint,
  Grid,
  Perfume: PerfumeIcon,
  Fragrance: PerfumeIcon,
};

export function CategorySidebar({ categories, activeSlug }: CategorySidebarProps) {
  const activeCategories = (categories || []).filter((c) => c.is_active !== false);

  return (
    <aside className="w-full bg-white rounded-2xl border border-[#F0E8F2] shadow-xs overflow-hidden">
      {/* Header with custom categories icon and soft pink background */}
      <div className="bg-[#FCE4EF] px-4 py-3 flex items-center gap-2.5 border-b border-[#F5D8E6]">
        <Image
          src={NAV_ICONS.categories}
          alt="Categorías"
          width={22}
          height={22}
          className="w-5 h-5 object-contain shrink-0"
        />
        <h2 className="text-sm font-bold text-[#6D4BB8] tracking-tight uppercase">
          Categorías
        </h2>
      </div>

      {/* Category List */}
      <nav aria-label="Categorías de productos">
        <ul className="divide-y divide-[#F7F2F9]">
          {activeCategories.map((cat) => {
            const IconComponent = ICON_MAP[cat.icon] || Grid;
            const customIcon = getCustomCategoryIcon(cat);
            const isActive = activeSlug === cat.slug;

            return (
              <li key={cat.id}>
                <Link
                  href={`/categoria/${cat.slug}`}
                  className={`flex items-center justify-between px-3.5 py-2.5 text-xs sm:text-[13px] font-medium transition-all group ${
                    isActive
                      ? "bg-[#EEEAFB] text-[#6D4BB8] font-semibold"
                      : "text-[#2E2A3B] hover:bg-[#EEEAFB] hover:text-[#6D4BB8]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all overflow-hidden ${
                        customIcon
                          ? isActive
                            ? "ring-1 ring-[#6D4BB8]/30 bg-white"
                            : "group-hover:scale-105"
                          : isActive
                          ? "bg-[#6D4BB8] text-white"
                          : "bg-[#FCE4EF]/70 text-[#6D4BB8] group-hover:bg-[#6D4BB8] group-hover:text-white"
                      }`}
                      style={customIcon ? { backgroundColor: cat.color || "#FCE4EF" } : undefined}
                    >
                      {customIcon ? (
                        <Image
                          src={customIcon}
                          alt={cat.name}
                          width={24}
                          height={24}
                          className="w-5.5 h-5.5 object-contain"
                        />
                      ) : (
                        <IconComponent className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                    </div>
                    <span className="truncate">{cat.name}</span>
                  </div>

                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 transition-all ${
                      isActive
                        ? "text-[#6D4BB8] translate-x-0.5"
                        : "text-[#7A7590]/50 group-hover:text-[#6D4BB8] group-hover:translate-x-0.5"
                    }`}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
