"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

type RevealVariant = "fade-up" | "fade";

interface RevealProps {
  children: ReactNode;
  className?: string;
  variant?: RevealVariant;
  delayMs?: number;
  once?: boolean;
  threshold?: number;
  rootMargin?: string;
}

export function Reveal({
  children,
  className,
  variant = "fade-up",
  delayMs = 0,
  once = true,
  threshold = 0.15,
  rootMargin = "0px 0px -10% 0px",
}: RevealProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  // Default to visible so SSR/initial paint never ships an empty page.
  // If the element is below the fold, we flip it to "hidden" on mount and
  // then reveal it as it scrolls into view.
  const [revealed, setRevealed] = useState(true);

  useEffect(() => {
    if (prefersReducedMotion) {
      setRevealed(true);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const inView = rect.top < window.innerHeight && rect.bottom > 0;
    if (!inView) setRevealed(false);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            if (once) observer.disconnect();
          } else if (!once) {
            setRevealed(false);
          }
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion, once, threshold, rootMargin]);

  const base = "will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out";
  const hidden = useMemo(() => {
    if (variant === "fade") return "opacity-0";
    return "opacity-0 translate-y-4";
  }, [variant]);
  const shown = useMemo(() => {
    if (variant === "fade") return "opacity-100";
    return "opacity-100 translate-y-0";
  }, [variant]);

  return (
    <div
      ref={ref}
      className={cn(base, revealed ? shown : hidden, className)}
      style={{ transitionDelay: `${delayMs}ms` }}
      data-revealed={revealed ? "true" : "false"}
    >
      {children}
    </div>
  );
}
