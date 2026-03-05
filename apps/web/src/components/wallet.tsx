"use client";
import { useDisconnect } from "wagmi";
import { useEffect, useRef, useState, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "./toast";
import { useMotionSafe } from "@/lib/motion";
import { useSupportsHover } from "@/hooks/useSupportsHover";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

type WalletProps = {
  networkSelector?: ReactNode;
  /** Show "Coming Soon" tooltip on hover instead of opening wallet */
  comingSoon?: boolean;
};

export function Wallet({ networkSelector, comingSoon = false }: WalletProps) {
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const comingSoonRef = useRef<HTMLButtonElement>(null);
  const { address, isConnectedStrict, isConnectionPending } = useWalletConnectionState();
  const { disconnect } = useDisconnect();
  const { push } = useToast();
  const { openWalletModal } = useWalletConnectAction();
  const { motionSafe } = useMotionSafe();
  const supportsHover = useSupportsHover();

  // Prevent hydration mismatch by only rendering after mount
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showComingSoon) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && comingSoonRef.current && !comingSoonRef.current.contains(target)) {
        setShowComingSoon(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [showComingSoon]);

  // Close mobile wallet menu when clicking outside
  useEffect(() => {
    if (!showMobileMenu) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setShowMobileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [showMobileMenu]);

  const handleCopyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      push("Address copied to clipboard", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy address:", err);
      push("Failed to copy address", "error");
    }
  };

  if (!mounted) {
    return (
      <button
        type="button"
        aria-busy="true"
        className="touch-target px-3 py-2 text-xs xs:px-5 xs:py-2.5 xs:text-sm rounded-full font-semibold transition-all bg-[#232323] text-white shadow-md dark:bg-accent dark:text-[#232323]"
      >
        <span className="max-xs:hidden">Connect Wallet</span>
        <span className="hidden max-xs:inline">Connect</span>
      </button>
    );
  }

  if (isConnectionPending) {
    return (
      <button
        type="button"
        aria-busy="true"
        onClick={() => openWalletModal()}
        className="px-6 py-2.5 rounded-full font-semibold text-sm transition-all bg-[#232323] text-white shadow-md dark:bg-accent dark:text-[#232323] opacity-80 hover:opacity-100"
      >
        Connecting Wallet...
      </button>
    );
  }

  if (isConnectedStrict && address) {
    const shortAddress = `${address.slice(0, 6)}…${address.slice(-4)}`;
    
    return (
      <>
        {/* ── Mobile connected state: compact pill with dropdown menu ── */}
        <div ref={mobileMenuRef} className="relative md:hidden">
          <button
            onClick={() => setShowMobileMenu((prev) => !prev)}
            className="px-4 py-2 rounded-full text-xs font-semibold"
            style={{
              background: "var(--foreground)",
              color: "var(--background)",
              fontFamily: "var(--font-secondary, Inter, sans-serif)",
            }}
            aria-haspopup="menu"
            aria-expanded={showMobileMenu}
          >
            {`${address.slice(0, 4)}…${address.slice(-3)}`}
          </button>

          {/* Dropdown menu */}
          <AnimatePresence>
            {showMobileMenu && (
              <motion.div
                {...motionSafe({
                  initial: { opacity: 0, y: -8, scale: 0.95 },
                  animate: { opacity: 1, y: 0, scale: 1 },
                  exit: { opacity: 0, y: -8, scale: 0.95 },
                  transition: { duration: 0.15 },
                })}
                className="absolute right-0 top-full mt-2 min-w-[160px] rounded-xl shadow-lg border overflow-hidden z-50"
                style={{
                  background: "var(--background)",
                  borderColor: "var(--border)",
                }}
                role="menu"
              >
                <button
                  onClick={() => {
                    handleCopyAddress();
                    setShowMobileMenu(false);
                  }}
                  className="w-full px-4 py-3 text-left text-sm font-medium flex items-center gap-3 transition-colors"
                  style={{ color: "var(--foreground)" }}
                  role="menuitem"
                >
                  {copied ? (
                    <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  )}
                  {copied ? "Copied!" : "Copy Address"}
                </button>
                <div className="h-px" style={{ background: "var(--border)" }} />
                <button
                  onClick={() => {
                    disconnect();
                    setShowMobileMenu(false);
                  }}
                  className="w-full px-4 py-3 text-left text-sm font-medium flex items-center gap-3 transition-colors text-red-500 hover:bg-red-500/10"
                  role="menuitem"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Disconnect
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Desktop connected state: network selector + address + disconnect ── */}
        <div className="hidden md:flex items-center gap-3 min-w-0">
          {networkSelector}

          <button
            onClick={handleCopyAddress}
            className="group flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-hover border border-border hover:border-foreground/20 transition-colors min-w-0"
            title="Click to copy full address"
          >
            <span className="text-sm font-mono text-foreground truncate">{shortAddress}</span>
            {copied ? (
              <svg className="w-4 h-4 text-green-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-muted group-hover:text-foreground transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            )}
          </button>

          <button className="btn-ghost px-3 py-2 text-sm" onClick={() => disconnect()}>
            Disconnect
          </button>
        </div>
      </>
    );
  }

  if (comingSoon) {
    return (
      <button
        ref={comingSoonRef}
        type="button"
        onMouseEnter={() => supportsHover && setShowComingSoon(true)}
        onMouseLeave={() => supportsHover && setShowComingSoon(false)}
        onClick={() => {
          if (supportsHover && showComingSoon) {
            return;
          }
          setShowComingSoon((value) => !value);
        }}
        onBlur={() => setShowComingSoon(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setShowComingSoon(false);
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setShowComingSoon((value) => !value);
          }
        }}
        className="touch-target inline-flex justify-center px-3 py-2 xs:px-5 xs:py-2.5 rounded-full font-semibold transition-all bg-[#232323] text-white shadow-md dark:bg-accent dark:text-[#232323] cursor-default"
        aria-expanded={showComingSoon}
        aria-label="Connect wallet coming soon"
      >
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
        <span className="max-xs:hidden">Connect Wallet</span>
        <span className="hidden max-xs:inline">Connect</span>
      </button>
    );
  }

  return (
    <button
      onClick={() => openWalletModal()}
      data-testid="connect-wallet-button"
      className="touch-target px-3 py-2 text-xs xs:px-5 xs:py-2.5 xs:text-sm rounded-full font-semibold transition-all bg-[#232323] text-white hover:bg-[#3a3a3a] active:scale-[0.98] shadow-md dark:bg-accent dark:text-[#232323] dark:hover:brightness-110"
    >
      <span className="max-xs:hidden">Connect Wallet</span>
      <span className="hidden max-xs:inline">Connect</span>
    </button>
  );
}
