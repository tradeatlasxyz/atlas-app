"use client";

import { useMemo, useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useSpring, useMotionValue, useInView } from "framer-motion";
import type { PoolMeta } from "@/lib/pools";
import { useMotionSafe } from "@/lib/motion";

/* Mobile detection hook */
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [breakpoint]);
  return isMobile;
}

/* ── Animated count-up number ── */
function AnimatedNumber({
  value,
  suffix = "",
  prefix = "",
  decimals = 1,
  duration = 1.5,
  style,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  duration?: number;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-50px" });
  const motionVal = useMotionValue(0);
  const spring = useSpring(motionVal, { duration: duration * 1000, bounce: 0 });
  const [display, setDisplay] = useState(`${prefix}0${suffix}`);

  useEffect(() => {
    if (inView) {
      motionVal.set(value);
    }
  }, [inView, value, motionVal]);

  useEffect(() => {
    const unsubscribe = spring.on("change", (v) => {
      setDisplay(`${prefix}${v.toFixed(decimals)}${suffix}`);
    });
    return unsubscribe;
  }, [spring, prefix, suffix, decimals]);

  return (
    <span ref={ref} style={style}>
      {display}
    </span>
  );
}

type WaitlistSignupProps = {
  cards?: PoolMeta[];
  disableInteractions?: boolean;
};

type PlaceholderCard = {
  title: string;
  chain: string;
  multiplier: string;
  winRate: string;
  sharpe: string;
  maxDd: string;
  timeframe: string;
  discovered: string;
};

const fallbackCards: PlaceholderCard[] = [
  {
    title: "Vault alpha",
    chain: "Arbitrum",
    multiplier: "1-10x",
    winRate: "64.2%",
    sharpe: "1.6",
    maxDd: "+12.4%",
    timeframe: "24h",
    discovered: "Jan 12",
  },
  {
    title: "Vault sigma",
    chain: "Arbitrum",
    multiplier: "1-8x",
    winRate: "58.9%",
    sharpe: "1.4",
    maxDd: "+9.7%",
    timeframe: "1w",
    discovered: "Jan 15",
  },
  {
    title: "Vault nova",
    chain: "Arbitrum",
    multiplier: "2-9x",
    winRate: "61.7%",
    sharpe: "1.8",
    maxDd: "+18.3%",
    timeframe: "24h",
    discovered: "Jan 18",
  },
  {
    title: "Vault delta",
    chain: "Arbitrum",
    multiplier: "1-12x",
    winRate: "55.3%",
    sharpe: "1.2",
    maxDd: "+7.6%",
    timeframe: "1m",
    discovered: "Jan 20",
  },
  {
    title: "Vault orion",
    chain: "Arbitrum",
    multiplier: "3-11x",
    winRate: "67.1%",
    sharpe: "2.1",
    maxDd: "+22.1%",
    timeframe: "24h",
    discovered: "Jan 21",
  },
  {
    title: "Vault pulse",
    chain: "Arbitrum",
    multiplier: "1-7x",
    winRate: "53.8%",
    sharpe: "1.1",
    maxDd: "+6.3%",
    timeframe: "1w",
    discovered: "Jan 23",
  },
  {
    title: "Vault grid",
    chain: "Arbitrum",
    multiplier: "2-10x",
    winRate: "60.4%",
    sharpe: "1.5",
    maxDd: "+14.8%",
    timeframe: "24h",
    discovered: "Jan 25",
  },
  {
    title: "Vault prime",
    chain: "Arbitrum",
    multiplier: "1-9x",
    winRate: "57.6%",
    sharpe: "1.3",
    maxDd: "+11.2%",
    timeframe: "1m",
    discovered: "Jan 28",
  },
];

/* ── Coming Soon tooltip wrapper ── */
function ComingSoonWrap({ children }: { children: React.ReactNode }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="relative block"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {children}
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap z-50"
            style={{ bottom: "calc(100% + 8px)" }}
          >
            <span
              className="px-4 py-1.5 rounded-full shadow-lg"
              style={{ background: "#1c1c1c", color: "#fff", fontFamily: "var(--font-secondary, Inter, sans-serif)", fontSize: "13px", fontWeight: 600 }}
            >
              Coming Soon
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PlaceholderVaultCard({
  card,
  index,
}: {
  card: PlaceholderCard;
  index: number;
}) {
  const { motionSafe } = useMotionSafe();
  const font = "var(--font-secondary, Inter, sans-serif)";

  return (
    <motion.div
      {...motionSafe({
        initial: { opacity: 0, y: 40 },
        whileInView: { opacity: 1, y: 0 },
        transition: { duration: 0.8, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] },
        whileHover: { y: -8, transition: { duration: 0.2 } },
      })}
      viewport={{ once: true }}
      className="w-full sm:w-[320px] flex-shrink-0 rounded-3xl p-5"
      style={{
        border: "1px solid var(--foreground)",
        background: "var(--card-bg, var(--background))",
      }}
    >
      <div
        className="rounded-2xl mb-4 overflow-hidden relative"
        style={{
          height: "140px",
          backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          imageRendering: "pixelated",
          border: "1px solid var(--foreground)",
        }}
      >
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
          <div>
            <h3
              style={{
                fontFamily: font,
                fontSize: "24px",
                fontWeight: 600,
                color: "#1c1c1c",
                lineHeight: 1,
                letterSpacing: "-0.02em",
                maxWidth: "180px",
              }}
            >
              {card.title}
            </h3>
            <p style={{ fontFamily: font, fontSize: "13px", color: "#1c1c1c", opacity: 0.7 }}>
              Trend
            </p>
          </div>
          <div
            className="px-3 py-1 rounded-full"
            style={{
              background: "#1c1c1c",
              fontFamily: font,
              fontSize: "11px",
              fontWeight: 600,
              color: "#fff",
            }}
          >
            {card.chain}
          </div>
        </div>
        <div
          className="absolute bottom-3 left-3"
          style={{
            fontFamily: font,
            fontSize: "36px",
            fontWeight: 700,
            color: "#1c1c1c",
            lineHeight: 0.9,
            letterSpacing: "-0.03em",
          }}
        >
          {card.multiplier}
        </div>
      </div>

      {/* Metrics — animated count-up */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { num: parseFloat(card.winRate), suffix: "%", label: "Win rate", decimals: 1 },
          { num: parseFloat(card.sharpe), suffix: "", label: "Sharpe", decimals: 1 },
          { num: parseFloat(card.maxDd.replace("+", "")), suffix: "%", prefix: "+", label: "Return", decimals: 1, isReturn: true },
        ].map((metric) => (
          <div key={metric.label} className="text-center">
            <div
              style={{
                fontFamily: font,
                fontSize: "20px",
                fontWeight: 600,
                color: metric.isReturn ? "#059669" : "var(--foreground)",
                lineHeight: 1,
              }}
            >
              <AnimatedNumber
                value={metric.num}
                suffix={metric.suffix}
                prefix={metric.prefix || ""}
                decimals={metric.decimals}
                duration={1.8}
              />
            </div>
            <div style={{ fontFamily: font, fontSize: "11px", color: "var(--foreground)", opacity: 0.6 }}>
              {metric.label}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl p-3 mb-4" style={{ background: "color-mix(in srgb, var(--foreground) 10%, transparent)" }}>
        <div className="flex items-center justify-center gap-4">
          <span style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)" }}>
            Timeframe: <span style={{ fontWeight: 600 }}>{card.timeframe}</span>
          </span>
          <span style={{ fontFamily: font, fontSize: "12px", color: "var(--foreground)" }}>
            Discovered: <span style={{ fontWeight: 600 }}>{card.discovered}</span>
          </span>
        </div>
      </div>

      {/* Deploy button (Coming Soon) */}
      <ComingSoonWrap>
        <div
          className="w-full py-3.5 rounded-2xl mb-3 text-center cursor-pointer"
          style={{
            background: "var(--foreground)",
            color: "var(--background)",
            fontFamily: font,
            fontSize: "16px",
            fontWeight: 600,
            border: "1px solid var(--foreground)",
          }}
        >
          Deploy
        </div>
      </ComingSoonWrap>

      <p
        className="text-center"
        style={{
          fontFamily: font,
          fontSize: "11px",
          color: "var(--foreground)",
          opacity: 0.6,
          lineHeight: 1.4,
        }}
      >
        Upgrade to view full strategy metrics. Parameters and code are never shown.
      </p>
    </motion.div>
  );
}

/* ── Mobile Vault Card (matching Atlas MobileVaultCards reference) ── */
function MobileVaultCard({ card }: { card: PlaceholderCard }) {
  const font = "var(--font-secondary, Inter, sans-serif)";
  const borderColor = "var(--foreground)";
  const textColor = "var(--foreground)";
  const subtleTextColor = "var(--muted, #8e8e93)";

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ border: `1px solid ${borderColor}`, background: "var(--card-bg, var(--background))" }}
    >
      {/* Banner */}
      <div
        className="p-4 relative"
        style={{
          backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          imageRendering: "pixelated",
          minHeight: "120px",
        }}
      >
        <div className="flex items-start justify-between">
          <div className="mb-2">
            <h3 style={{ fontFamily: font, fontSize: "22px", fontWeight: 600, color: "#1c1c1c" }}>
              {card.title}
            </h3>
            <span style={{ fontFamily: font, fontSize: "12px", color: "#666" }}>
              Trend
            </span>
          </div>
          <div className="px-3 py-1 rounded-full" style={{ background: "#1c1c1c" }}>
            <span style={{ fontFamily: font, fontSize: "11px", fontWeight: 600, color: "#fff" }}>
              {card.chain}
            </span>
          </div>
        </div>
        <div style={{ fontFamily: font, fontSize: "28px", fontWeight: 600, color: "#1c1c1c" }}>
          {card.multiplier}
        </div>
      </div>

      {/* Stats Row */}
      <div className="flex items-center justify-around p-4">
        <div className="text-center">
          <div style={{ fontFamily: font, fontSize: "18px", fontWeight: 600, color: textColor }}>{card.winRate}</div>
          <div style={{ fontFamily: font, fontSize: "11px", color: subtleTextColor }}>Win rate</div>
        </div>
        <div className="text-center">
          <div style={{ fontFamily: font, fontSize: "18px", fontWeight: 600, color: textColor }}>{card.sharpe}</div>
          <div style={{ fontFamily: font, fontSize: "11px", color: subtleTextColor }}>Sharpe</div>
        </div>
        <div className="text-center">
          <div style={{ fontFamily: font, fontSize: "18px", fontWeight: 600, color: "#059669" }}>{card.maxDd}</div>
          <div style={{ fontFamily: font, fontSize: "11px", color: subtleTextColor }}>Return</div>
        </div>
      </div>

      {/* Info row */}
      <div className="px-4 pb-3">
        <div
          className="rounded-full px-4 py-2 text-center mb-3"
          style={{ background: "color-mix(in srgb, var(--foreground) 8%, transparent)" }}
        >
          <span style={{ fontFamily: font, fontSize: "12px", color: textColor }}>
            Timeframe: <strong>{card.timeframe}</strong>
            <span style={{ margin: "0 8px", opacity: 0.4 }}>•</span>
            Discovered: <strong>{card.discovered}</strong>
          </span>
        </div>

        {/* Deploy button */}
        <ComingSoonWrap>
          <div
            className="w-full py-3 rounded-full text-center"
            style={{
              background: "var(--foreground)",
              color: "var(--background)",
              fontFamily: font,
              fontSize: "15px",
              fontWeight: 600,
            }}
          >
            Deploy
          </div>
        </ComingSoonWrap>

        <p
          className="text-center mt-2"
          style={{ fontFamily: font, fontSize: "11px", color: textColor, opacity: 0.5, lineHeight: 1.4 }}
        >
          Upgrade to view full strategy metrics. Parameters and code are never shown.
        </p>
      </div>
    </div>
  );
}

export function WaitlistSignup({ cards = [], disableInteractions = false }: WaitlistSignupProps) {
  const { motionSafe } = useMotionSafe();
  const isMobile = useIsMobile();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  /* Mobile carousel state */
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scrollToCard = useCallback((index: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const cardWidth = container.offsetWidth;
    const gap = 16;
    container.scrollTo({ left: index * (cardWidth + gap), behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (!isMobile) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const cardWidth = container.offsetWidth;
      const gap = 16;
      const idx = Math.round(container.scrollLeft / (cardWidth + gap));
      setActiveCardIndex(Math.max(0, idx));
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [isMobile]);

  const placeholderCards = useMemo<PlaceholderCard[]>(() => {
    if (cards.length > 0) {
      const chains = ["Arbitrum"];
      return cards.slice(0, 8).map((c, index) => {
        const fallback = fallbackCards[index % fallbackCards.length];
        return {
          ...fallback,
          title: c.name || fallback.title,
          chain: chains[index % chains.length],
          discovered: `Pool ${index + 1}`,
        };
      });
    }
    return fallbackCards;
  }, [cards]);

  const interactionsDisabled = disableInteractions || status === "loading";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (disableInteractions) return;

    if (!email || !email.includes("@")) {
      setStatus("error");
      setMessage("Please enter a valid email address.");
      return;
    }

    setStatus("loading");

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (!response.ok) {
        setStatus("error");
        setMessage(data.error || "Something went wrong. Please try again.");
        return;
      }

      setStatus("success");
      setMessage(data.alreadyExists ? "You're already on the waitlist!" : "Thanks! We'll notify you before vaults unlock.");
      setEmail("");
    } catch {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  };

  const borderWidth = "1px";

  return (
    <section className="relative py-8 md:py-20" id="waitlist-section">
      <div className="max-w-[1400px] mx-auto px-4 md:px-6">
        {/* Heading + subtitle */}
        <motion.div
          {...motionSafe({
            initial: { opacity: 0, y: 40 },
            whileInView: { opacity: 1, y: 0 },
            transition: { duration: 1, ease: [0.22, 1, 0.36, 1] },
          })}
          viewport={{ once: true }}
          className="max-w-[800px] mx-auto px-4 sm:px-8 py-4 sm:py-6"
        >
          <div className="text-center flex flex-col items-center">
            <h2
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(28px, 7vw, 72px)",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "var(--foreground)",
                marginBottom: "1rem",
                lineHeight: 1.15,
              }}
            >
              Get Early Access To Atlas Vaults
            </h2>
          </div>
        </motion.div>

        {/* Vault cards — mobile: snap-scroll carousel, desktop: infinite marquee */}
        <motion.div
          {...motionSafe({
            initial: { opacity: 0, y: 60 },
            whileInView: { opacity: 1, y: 0 },
            transition: { duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] },
          })}
          viewport={{ once: true }}
        >
          {isMobile ? (
            /* ── MOBILE: Horizontal snap-scroll carousel ── */
            <>
              <div
                ref={scrollContainerRef}
                className="overflow-x-auto pb-4"
                style={{
                  scrollbarWidth: "none",
                  msOverflowStyle: "none",
                  WebkitOverflowScrolling: "touch",
                  scrollSnapType: "x mandatory",
                  paddingLeft: "16px",
                  paddingRight: "16px",
                }}
              >
                <style jsx>{`
                  div::-webkit-scrollbar { display: none; }
                `}</style>
                <div className="flex gap-4">
                  {placeholderCards.slice(0, 4).map((card, idx) => (
                    <div
                      key={`${card.title}-mobile-${idx}`}
                      className="flex-shrink-0"
                      style={{ width: "calc(100vw - 64px)", scrollSnapAlign: "center" }}
                    >
                      <MobileVaultCard card={card} />
                    </div>
                  ))}
                </div>
              </div>
              {/* Navigation dots */}
              <div className="flex justify-center gap-2 mt-3">
                {placeholderCards.slice(0, 4).map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => scrollToCard(idx)}
                    className="w-2 h-2 rounded-full transition-all"
                    style={{
                      background: activeCardIndex === idx ? "var(--foreground)" : "var(--foreground)",
                      opacity: activeCardIndex === idx ? 1 : 0.25,
                    }}
                  />
                ))}
              </div>
            </>
          ) : (
            /* ── DESKTOP: Infinite marquee ── */
            <>
              <div
                className="overflow-hidden py-8 relative"
                id="vault-cards-row"
                onMouseEnter={(e) => {
                  const track = e.currentTarget.querySelector<HTMLElement>("[data-marquee]");
                  if (track) track.style.animationPlayState = "paused";
                }}
                onMouseLeave={(e) => {
                  const track = e.currentTarget.querySelector<HTMLElement>("[data-marquee]");
                  if (track) track.style.animationPlayState = "running";
                }}
              >
                {/* Edge fades */}
                <div className="pointer-events-none absolute inset-y-0 left-0 w-20 z-10" style={{ background: "linear-gradient(to right, var(--background), transparent)" }} />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-20 z-10" style={{ background: "linear-gradient(to left, var(--background), transparent)" }} />

                <div
                  data-marquee
                  className="flex gap-6"
                  style={{
                    width: "max-content",
                    animation: "marquee-scroll 60s linear infinite",
                  }}
                >
                  {/* Render cards twice for seamless loop */}
                  {[...placeholderCards, ...placeholderCards].map((card, idx) => (
                    <div key={`${card.title}-${idx}`} className="shrink-0">
                      <PlaceholderVaultCard card={card} index={idx % placeholderCards.length} />
                    </div>
                  ))}
                </div>
              </div>

              <style jsx>{`
                @keyframes marquee-scroll {
                  0% { transform: translateX(0); }
                  100% { transform: translateX(-50%); }
                }
              `}</style>
            </>
          )}
        </motion.div>

        <motion.div
          {...motionSafe({
            initial: { opacity: 0, y: 40 },
            whileInView: { opacity: 1, y: 0 },
            transition: { duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] },
          })}
          viewport={{ once: true }}
        >
          <form onSubmit={handleSubmit} className="mt-8 md:mt-12 flex flex-col sm:flex-row gap-3 max-w-[500px] mx-auto" id="waitlist-form-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              required
              disabled={interactionsDisabled}
              className="flex-1 px-5 py-3 md:px-6 md:py-4 rounded-full outline-none transition-colors"
              style={{
                fontFamily: "var(--font-secondary, Inter, sans-serif)",
                fontSize: "14px",
                background: "transparent",
                border: `${borderWidth} solid var(--foreground)`,
                color: "var(--foreground)",
              }}
            />
            <motion.button
              type="submit"
              {...motionSafe({
                whileHover: { scale: 1.02 },
                whileTap: { scale: 0.98 },
              })}
              disabled={interactionsDisabled}
              className="touch-target min-h-[44px] px-6 py-3 md:px-8 md:py-4 rounded-full"
              style={{
                background: "var(--foreground)",
                color: "var(--background)",
                fontFamily: "var(--font-secondary, Inter, sans-serif)",
                fontSize: "14px",
                fontWeight: 600,
                border: `${borderWidth} solid var(--foreground)`,
                cursor: interactionsDisabled ? "not-allowed" : "pointer",
              }}
            >
              {status === "loading" ? "..." : "Join waitlist"}
            </motion.button>
          </form>

          <p
            className="text-center mt-4 max-w-[560px] mx-auto"
            style={{
              fontFamily: "var(--font-secondary, Inter, sans-serif)",
              fontSize: "13px",
              color: status === "error" ? "#ef4444" : status === "success" ? "#10b981" : "var(--foreground)",
              opacity: status === "idle" ? 0.6 : 1,
            }}
          >
            {status === "idle" ? (
              <>
                Join to get notified when vault trading goes live.
              </>
            ) : (
              message
            )}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
