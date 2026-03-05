"use client";

import { useState, useEffect, useRef, useCallback, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOCS_URL } from "@/config/brand";
import { ThemeToggle } from "./theme-toggle";

interface NavItem {
  label: string;
  href: string;
  external?: boolean;
  disabled?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Account",
    items: [
      { label: "My Deposits", href: "/my-deposits" },
      { label: "Staking", href: "/staking" },
      { label: "Referrals", href: "/referrals" },
    ],
  },
  {
    label: "Browse",
    items: [
      { label: "Explore", href: "/explore" },
      { label: "Strategy Discovery", href: "/strategies/discovery" },
      { label: "Performance", href: "/performance" },
      { label: "Leaderboard", href: "/leaderboard" },
      { label: "Docs", href: DOCS_URL, external: true },
    ],
  },
];

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  disabled?: boolean;
  triggerRef?: RefObject<HTMLButtonElement>;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export function MobileNav({ isOpen, onClose, disabled = false, triggerRef }: MobileNavProps) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const drawerRef = useRef<HTMLDivElement>(null);
  const lastPathname = useRef(pathname);

  const closeAndRestoreFocus = useCallback(() => {
    onClose();
    setOpenGroups(new Set());
    if (triggerRef?.current) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, [onClose, triggerRef]);

  // Close menu on navigation
  useEffect(() => {
    if (!isOpen) {
      lastPathname.current = pathname;
      return;
    }
    if (lastPathname.current !== pathname) {
      closeAndRestoreFocus();
    }
    lastPathname.current = pathname;
  }, [pathname, closeAndRestoreFocus, isOpen]);

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const drawer = drawerRef.current;
    if (!drawer) return;

    const getFocusableElements = () =>
      Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (node) =>
          !node.hasAttribute("disabled") &&
          node.tabIndex !== -1 &&
          node.offsetParent !== null,
      );

    const focusables = getFocusableElements();
    focusables[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      const focusablesNow = getFocusableElements();
      if (event.key === "Escape") {
        event.preventDefault();
        closeAndRestoreFocus();
        return;
      }

      if (event.key !== "Tab" || focusablesNow.length === 0) {
        return;
      }

      const first = focusablesNow[0];
      const last = focusablesNow[focusablesNow.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!drawer.contains(active)) {
        event.preventDefault();
        first?.focus({ preventScroll: true });
        return;
      }

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last?.focus();
        return;
      }

      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeAndRestoreFocus]);

  const toggleGroup = (groupLabel: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupLabel)) {
        next.delete(groupLabel);
      } else {
        next.add(groupLabel);
      }
      return next;
    });
  };

  const isItemActive = (href: string) => {
    if (href.startsWith("http") || href.startsWith("#")) {
      return false;
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/55 z-[9998] md:hidden"
        onClick={closeAndRestoreFocus}
        aria-hidden="true"
      />

      {/* Drawer — slides in from right, matching Figma VaultNav design */}
      <div
        ref={drawerRef}
        className="fixed inset-y-0 right-0 w-[280px] max-w-[85vw] z-[9999] md:hidden overflow-y-auto safe-area-inset-bottom animate-slide-in-right"
        style={{
          backgroundColor: "var(--background)",
          borderLeft: "1px solid var(--border)",
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation drawer"
      >
        <div className="flex flex-col h-full px-6">
          {/* Navigation — starts below the fixed nav bar; Account and Browse as outlined pill buttons with arrows */}
          <nav className="flex-1 pt-24 space-y-4">
            {navGroups.map((group) => {
              const isGroupOpen = openGroups.has(group.label);

              return (
                <div key={group.label}>
                  {/* Group pill button — full width, outlined, rounded-full */}
                  <button
                    type="button"
                    onClick={() => !disabled && toggleGroup(group.label)}
                    className="w-full px-6 py-3 rounded-full border border-foreground/20 flex items-center justify-between transition-colors hover:border-foreground/40"
                    style={{
                      fontSize: "16px",
                      fontWeight: 500,
                      color: "var(--foreground)",
                    }}
                    aria-disabled={disabled}
                    tabIndex={disabled ? -1 : 0}
                  >
                    <span>{group.label}</span>
                    {/* Arrow icon — rotates when open */}
                    <svg
                      className={`w-4 h-4 transition-transform duration-200 ${isGroupOpen ? "rotate-90" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>

                  {/* Expanded sub-items */}
                  {isGroupOpen && !disabled && (
                    <div className="mt-2 ml-4 space-y-1">
                      {group.items.map((item) => {
                        const active = isItemActive(item.href);
                        const linkProps = item.external
                          ? { href: item.href, target: "_blank" as const, rel: "noopener noreferrer" }
                          : { href: item.href };

                        return (
                          <Link
                            key={item.href}
                            {...linkProps}
                            className={`block px-4 py-2.5 rounded-lg text-sm transition-colors ${active
                                ? "text-foreground font-semibold"
                                : "text-foreground/60 hover:text-foreground"
                              }`}
                            onClick={closeAndRestoreFocus}
                          >
                            {item.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Footer — Theme toggle in circle at bottom-left, matching Figma */}
          <div className="pb-6 pt-4">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </>
  );
}
