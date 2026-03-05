"use client";
import { Wallet } from "./wallet";
import { ThemeToggle } from "./theme-toggle";
import { NetworkSelector } from "./network-selector";
import { DropdownMenu } from "./DropdownMenu";
import { MobileNav } from "./MobileNav";
import { BrandLogo } from "./BrandLogo";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_CHAIN_ID } from "@/config/networks";
import { DOCS_URL } from "@/config/brand";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";

const NETWORK_STORAGE_KEY = "atlas-selected-network";

export function Nav({ disableNonWalletActions = false }: { disableNonWalletActions?: boolean }) {
  const [network, setNetwork] = useState(DEFAULT_CHAIN_ID.toString());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { isConnectedStrict } = useWalletConnectionState();

  useEffect(() => {
    const stored = localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored) setNetwork(stored);
  }, []);

  const handleNetworkChange = (value: string) => {
    setNetwork(value);
    localStorage.setItem(NETWORK_STORAGE_KEY, value);
    window.dispatchEvent(new CustomEvent("network-changed", { detail: { network: value } }));
  };

  const networkSelector = <NetworkSelector value={network} onChange={handleNetworkChange} />;

  const browseItems = [
    { label: "Explore", href: "/explore" },
    { label: "Strategy Discovery", href: "/strategies/discovery" },
    { label: "Performance", href: "/performance", disabled: true },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Docs", href: DOCS_URL, external: true },
  ];

  const accountItems = [
    { label: "My Deposits", href: "/my-deposits" },
    { label: "Staking", href: "/staking", disabled: true },
    { label: "Referrals", href: "/referrals" },
  ];

  /* ── Logo (icon-only on mobile, full on desktop) ── */
  const logoContent = disableNonWalletActions ? (
    <div className="flex items-center">
      <BrandLogo size={32} variant="full" priority />
    </div>
  ) : (
    <Link href="/" className="flex items-center">
      <BrandLogo size={32} variant="full" priority />
    </Link>
  );

  return (
    <>
      {/* ── MOBILE NAV (< md) ── */}
      <div className="relative z-50 flex md:hidden items-center justify-between gap-3">
        {/* Left: hamburger */}
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => {
            if (disableNonWalletActions) return;
            setMobileMenuOpen((prev) => !prev);
          }}
          className="w-10 h-10 flex items-center justify-center rounded-full border border-foreground shrink-0"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-disabled={disableNonWalletActions}
          aria-haspopup="dialog"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>

        {/* Center: logo */}
        <div className="flex-1 flex justify-center">
          {logoContent}
        </div>

        {/* Right: wallet */}
        <div className="shrink-0">
          <Wallet networkSelector={isConnectedStrict ? networkSelector : undefined} />
        </div>
      </div>

      {/* ── DESKTOP NAV (>= md) ── */}
      <div className="relative z-50 hidden md:flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">{logoContent}</div>

        <nav className="flex gap-3 items-center" aria-label="Primary">
          <DropdownMenu label="Account" items={accountItems} variant="pill" />
          <DropdownMenu label="Browse" items={browseItems} variant="pill" />
        </nav>

        <div className="flex-1 min-w-0 flex items-center justify-end gap-3">
          <ThemeToggle />
          <Wallet networkSelector={isConnectedStrict ? networkSelector : undefined} />
        </div>
      </div>

      <MobileNav
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        disabled={disableNonWalletActions}
        triggerRef={menuButtonRef}
      />
    </>
  );
}
