import Link from "next/link";
import Image from "next/image";
import { Heart } from "lucide-react";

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

  const iconBoxSizes = {
    sm: "w-8 h-8 rounded-xl",
    md: "w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl",
    lg: "w-12 h-12 sm:w-14 sm:h-14 rounded-2xl",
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
          {/* Official Alyshop App Icon */}
          <div className="relative flex items-center justify-center shrink-0">
            <div
              className={`${iconBoxSizes[size]} overflow-hidden shadow-xs border border-[#6D4BB8]/20 group-hover:scale-105 transition-all duration-200 bg-[#2E0B52]`}
            >
              <Image
                src="/icons/alyshop-logo.png"
                alt={storeName}
                width={56}
                height={56}
                className="w-full h-full object-cover"
                priority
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
