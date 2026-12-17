import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";

interface LogoProps {
  showSlogan?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
  logoUrl?: string;
  storeName?: string;
}

export function Logo({
  showSlogan = true,
  className = "",
  size = "md",
  logoUrl,
  storeName = "alyshop",
}: LogoProps) {
  const textSizes = {
    sm: "text-xl sm:text-2xl",
    md: "text-2xl sm:text-4xl",
    lg: "text-4xl sm:text-5xl",
  };

  return (
    <Link
      href="/"
      className={`group inline-flex items-center gap-1.5 sm:gap-2.5 min-w-0 transition-transform active:scale-95 ${className}`}
      aria-label={`${storeName} - Inicio`}
    >
      {logoUrl ? (
        <div className="flex flex-col min-w-0">
          <div className="relative flex items-center">
            {/* Custom Uploaded Logo */}
            <img
              src={logoUrl}
              alt={storeName}
              className={`${
                size === "sm"
                  ? "h-7 sm:h-8 max-w-[110px] sm:max-w-[140px]"
                  : size === "lg"
                  ? "h-11 sm:h-13 max-w-[200px] sm:max-w-[220px]"
                  : "h-8 sm:h-10 max-w-[115px] sm:max-w-[180px]"
              } w-auto object-contain transition-transform group-hover:scale-102`}
            />
          </div>
          {showSlogan && (
            <span className="hidden sm:flex text-[11px] sm:text-[12px] text-[#7A7590] italic font-normal tracking-tight items-center gap-1 mt-0.5 truncate">
              Todo lo que necesitas, en un solo lugar
            </span>
          )}
        </div>
      ) : (
        <>
          {/* Shopping bag icon with small heart inside */}
          <div className="relative flex items-center justify-center shrink-0">
            <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#FCE4EF] to-[#EEEAFB] flex items-center justify-center shadow-xs border border-[#F0E8F2] group-hover:rotate-[-4deg] transition-all duration-200">
              <ShoppingBag
                className="w-4 h-4 sm:w-6 sm:h-6 text-[#6D4BB8]"
                strokeWidth={1.75}
              />
              <Heart
                className="w-2 h-2 sm:w-3 sm:h-3 text-[#F472A8] fill-[#F472A8] absolute top-4.5 right-1.5 sm:top-5.5 sm:right-2"
              />
            </div>
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1 leading-none">
              <span
                className={`font-script font-normal text-[#6D4BB8] tracking-tight group-hover:text-[#5837A3] transition-colors truncate ${textSizes[size]}`}
              >
                {storeName}
              </span>
              <Heart
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F472A8] fill-[#F472A8] animate-pulse inline-block shrink-0"
              />
            </div>
            {showSlogan && (
              <span className="hidden sm:flex text-[11px] sm:text-[12px] text-[#7A7590] italic font-normal tracking-tight items-center gap-1 mt-0.5 truncate">
                Todo lo que necesitas, en un solo lugar
              </span>
            )}
          </div>
        </>
      )}
    </Link>
  );
}
