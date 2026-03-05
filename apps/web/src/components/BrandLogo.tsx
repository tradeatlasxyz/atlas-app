"use client";

import Image from "next/image";
import { useTheme } from "next-themes";
import { BRAND_ASSETS, BRAND_NAME } from "@/config/brand";

interface BrandLogoProps {
  size?: number;
  className?: string;
  priority?: boolean;
  variant?: "mark" | "markOnly" | "full";
}

export function BrandLogo({ size = 40, className = "", priority = false, variant = "markOnly" }: BrandLogoProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  if (variant === "full") {
    // Full wordmark logo — switches between dark-text (light bg) and light-text (dark bg) variants
    const src = isDark ? BRAND_ASSETS.logoFullNegative : BRAND_ASSETS.logoFullPrimary;
    return (
      <Image
        src={src}
        alt={`${BRAND_NAME} logo`}
        width={size * 2.5}
        height={size}
        priority={priority}
        className={className}
      />
    );
  }

  // Mark-only icon — accent purple (works on both themes)
  return (
    <Image
      src={BRAND_ASSETS.markAccent}
      alt={`${BRAND_NAME} mark`}
      width={size}
      height={size}
      priority={priority}
      className={className}
    />
  );
}
