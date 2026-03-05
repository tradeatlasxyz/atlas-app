"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/cn";
import { useMotionSafe } from "@/lib/motion";
import { useSupportsHover } from "@/hooks/useSupportsHover";

interface DropdownItem {
  label: string;
  href: string;
  external?: boolean;
  /** If true, item is shown but greyed out and not clickable */
  disabled?: boolean;
}

interface DropdownMenuProps {
  label: string;
  items: DropdownItem[];
  buttonClassName?: string;
  /** "default" = plain text with ▼ caret; "pill" = bordered pill with → arrow (wireframe style) */
  variant?: "default" | "pill";
  disabled?: boolean;
  /** Show "Coming Soon" tooltip on hover instead of opening */
  comingSoon?: boolean;
}

export function DropdownMenu({ label, items, buttonClassName, variant = "default", disabled = false, comingSoon = false }: DropdownMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pathname = usePathname();
  const { motionSafe } = useMotionSafe();
  const supportsHover = useSupportsHover();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (!isOpen) return;
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside as EventListener);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside as EventListener);
    };
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
    setIsMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  const [showComingSoon, setShowComingSoon] = useState(false);
  const isDisabled = disabled || comingSoon;

  const handleMouseEnter = () => {
    if (comingSoon) {
      setShowComingSoon(true);
      return;
    }
    if (isDisabled) return;
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (comingSoon) {
      setShowComingSoon(false);
      return;
    }
    if (isDisabled) return;
    closeTimeoutRef.current = setTimeout(() => setIsOpen(false), 150);
  };

  const isActive = items.some((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  const isPill = variant === "pill";

  return (
    <div
      ref={dropdownRef}
      className="relative"
      onMouseEnter={supportsHover ? handleMouseEnter : undefined}
      onMouseLeave={supportsHover ? handleMouseLeave : undefined}
    >
      {/* Desktop */}
      <div className="hidden md:block">
        <AnimatePresence>
          {showComingSoon && (
            <motion.div
              {...motionSafe({
                initial: { opacity: 0, y: 8, scale: 0.9 },
                animate: { opacity: 1, y: 0, scale: 1 },
                exit: { opacity: 0, y: 8, scale: 0.9 },
                transition: { duration: 0.2 },
              })}
              className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap z-50"
              style={{ bottom: "calc(100% + 8px)" }}
            >
              <span
                className="px-4 py-1.5 rounded-full shadow-lg"
                style={{ background: "#1c1c1c", color: "#fff", fontFamily: "Inter, sans-serif", fontSize: "13px", fontWeight: 600 }}
              >
                Coming Soon
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        <button
          type="button"
          onClick={() => {
            if (isDisabled) return;
            if (comingSoon) {
              if (supportsHover && showComingSoon) {
                return;
              }
              setShowComingSoon((value) => !value);
              return;
            }
            setIsOpen((value) => !value);
          }}
          className={cn(
            "touch-target flex items-center gap-1.5 whitespace-nowrap transition-colors",
            isPill
              ? "px-4 py-2 text-sm font-medium rounded-full border border-border text-foreground hover:bg-surface-hover"
              : cn("text-sm", isActive ? "text-foreground" : "text-muted hover:text-foreground"),
            isDisabled ? "cursor-default hover:bg-transparent" : "",
            buttonClassName,
          )}
          aria-expanded={isOpen}
          aria-haspopup="true"
          aria-disabled={isDisabled}
          tabIndex={isDisabled ? -1 : 0}
        >
          {label}
          {isPill ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          ) : (
            <svg
              className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          )}
        </button>

        {isOpen && !isDisabled && (
          <div
            className="absolute top-full left-0 pt-1 w-48 z-[100]"
            onMouseEnter={supportsHover ? handleMouseEnter : undefined}
            onMouseLeave={supportsHover ? handleMouseLeave : undefined}
          >
            <div className="rounded-lg bg-background-secondary border border-border shadow-lg py-1">
              {items.map((item) => {
                const itemIsActive = pathname === item.href || pathname.startsWith(item.href + "/");

                if (item.disabled) {
                  return (
                    <span
                      key={item.href}
                      className="touch-target block px-4 py-2 text-sm text-muted/50 cursor-default select-none"
                    >
                      {item.label}
                      <span className="ml-2 text-xs opacity-60">Coming Soon</span>
                    </span>
                  );
                }

                const linkProps = item.external
                  ? { href: item.href, target: "_blank" as const, rel: "noopener noreferrer" }
                  : { href: item.href };

                return (
                  <Link
                    key={item.href}
                    {...linkProps}
                    className={`touch-target block px-4 py-2 text-sm transition-colors ${itemIsActive
                      ? "bg-surface-active text-foreground font-medium"
                      : "text-muted hover:bg-surface-hover hover:text-foreground"
                      }`}
                    onClick={() => setIsOpen(false)}
                  >
                    {item.label}
                    {item.external && (
                      <svg className="inline-block w-3 h-3 ml-1 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Mobile */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => !isDisabled && setIsMobileOpen(!isMobileOpen)}
          className={`touch-target flex items-center justify-between w-full px-4 py-2 text-sm transition-colors ${isActive ? "text-foreground" : "text-muted"
            }`}
          aria-expanded={isMobileOpen}
          aria-disabled={isDisabled}
          tabIndex={isDisabled ? -1 : 0}
        >
          <span>{label}</span>
          <svg
            className={`w-4 h-4 transition-transform ${isMobileOpen ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {isMobileOpen && !isDisabled && (
          <div className="pl-4 space-y-1">
            {items.map((item) => {
              if (item.disabled) {
                return (
                  <span
                    key={item.href}
                    className="touch-target block px-4 py-2 text-sm rounded text-muted/50 cursor-default select-none"
                  >
                    {item.label}
                    <span className="ml-2 text-xs opacity-60">Coming Soon</span>
                  </span>
                );
              }

              const itemIsActive = pathname === item.href || pathname.startsWith(item.href + "/");
              const linkProps = item.external
                ? { href: item.href, target: "_blank" as const, rel: "noopener noreferrer" }
                : { href: item.href };

              return (
                <Link
                  key={item.href}
                  {...linkProps}
                  className={`touch-target block px-4 py-2 text-sm rounded transition-colors ${itemIsActive
                    ? "bg-surface-active text-foreground font-medium"
                    : "text-muted hover:bg-surface-hover hover:text-foreground"
                    }`}
                  onClick={() => setIsMobileOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
