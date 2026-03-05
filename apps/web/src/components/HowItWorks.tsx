"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useCallback } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/** Placeholder box with diagonal cross — matches the wireframe style. */
function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={`relative w-full aspect-[4/3] rounded-2xl border border-border bg-surface overflow-hidden ${className ?? ""}`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full text-border"
      >
        <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth="0.5" />
        <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" strokeWidth="0.5" />
      </svg>
    </div>
  );
}

const STEPS = [
  {
    number: "01",
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5"
        />
      </svg>
    ),
    title: "Generate",
    description:
      "Our AI generates and backtests thousands of trading strategy variations across multiple assets and market conditions.",
  },
  {
    number: "02",
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z"
        />
      </svg>
    ),
    title: "Curate",
    description:
      "Only strategies that pass strict thresholds make it to deployment. Minimum Sharpe ratio, maximum drawdown, consistent win rate.",
  },
  {
    number: "03",
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
        />
      </svg>
    ),
    title: "Deposit",
    description:
      "Choose a vault that matches your risk tolerance, deposit USDC or other supported assets, and the vault trades automatically.",
  },
];

export function HowItWorks() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  const handleScroll = useCallback(() => {
    const section = sectionRef.current;
    if (!section) return;

    const rect = section.getBoundingClientRect();
    const sectionHeight = section.offsetHeight;
    const viewportHeight = window.innerHeight;

    // How far through the section we've scrolled (0 = top just entered, 1 = bottom leaving)
    const rawProgress = -rect.top / (sectionHeight - viewportHeight);
    const progress = Math.max(0, Math.min(1, rawProgress));

    // Divide the scroll range into equal segments for each step
    const stepCount = STEPS.length;
    const stepIndex = Math.min(stepCount - 1, Math.floor(progress * stepCount));
    setActiveStep(stepIndex);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll(); // Initial check
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll, prefersReducedMotion]);

  // For reduced motion, just show all steps normally
  if (prefersReducedMotion) {
    return (
      <section id="how-it-works" className="py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-12">
            <p className="text-sm font-medium text-accent mb-2 tracking-wide uppercase">How It works</p>
            <h2 className="text-3xl md:text-5xl font-display font-light tracking-tight">How It Works</h2>
            <p className="text-muted mt-3 text-base max-w-xl mx-auto">
              From AI generation to live trading in three simple steps
            </p>
          </div>
          {STEPS.map((step) => (
            <div key={step.number} className="grid md:grid-cols-2 gap-12 items-center py-10 border-t border-border">
              <div>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-foreground/15 bg-background/60 mb-5">
                  <span className="w-2 h-2 rounded-full bg-accent" />
                  <span className="text-sm font-medium">Step {step.number}</span>
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent/20 to-accent2/20 flex items-center justify-center text-accent border border-border">
                    {step.icon}
                  </div>
                  <h3 className="text-3xl md:text-4xl font-display font-light tracking-tight">{step.title}</h3>
                </div>
                <p className="text-muted text-base leading-relaxed max-w-md">{step.description}</p>
              </div>
              <ImagePlaceholder />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      /* 100vh per step + one viewport of buffer = enough scroll room */
      style={{ height: `${(STEPS.length + 1) * 100}vh` }}
      className="relative"
    >
      {/* Sticky viewport-pinned container */}
      <div className="sticky top-0 h-screen flex flex-col overflow-hidden py-8 md:py-12">
        <div className="max-w-7xl mx-auto px-4 w-full flex flex-col h-full">
          {/* Header — fixed height */}
          <div className="text-center mb-6 md:mb-8 flex-shrink-0">
            <p className="text-sm font-medium text-accent mb-2 tracking-wide uppercase">How It works</p>
            <h2 className="text-3xl md:text-5xl font-display font-light tracking-tight">How It Works</h2>
            <p className="text-muted mt-3 text-base max-w-xl mx-auto">
              From AI generation to live trading in three simple steps
            </p>
          </div>

          {/* Step content — two column layout, takes remaining space */}
          <div className="grid md:grid-cols-2 gap-6 md:gap-12 lg:gap-16 items-center flex-1 min-h-0">
            {/* Left: Text content */}
            <div className="relative h-full">
              {STEPS.map((step, index) => {
                const isActive = index === activeStep;

                return (
                  <div
                    key={step.number}
                    className="absolute inset-0 flex flex-col justify-center transition-all duration-700 ease-out"
                    style={{
                      opacity: isActive ? 1 : 0,
                      transform: isActive
                        ? "translateY(0px)"
                        : index > activeStep
                          ? "translateY(60px)"
                          : "translateY(-60px)",
                      pointerEvents: isActive ? "auto" : "none",
                    }}
                    aria-hidden={!isActive}
                  >
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-foreground/15 bg-background/60 backdrop-blur-sm mb-5 w-fit">
                      <span className="w-2 h-2 rounded-full bg-accent" />
                      <span className="text-sm font-medium">Step {step.number}</span>
                    </div>

                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent/20 to-accent2/20 flex items-center justify-center text-accent border border-border">
                        {step.icon}
                      </div>
                      <h3 className="text-3xl md:text-4xl font-display font-light tracking-tight">{step.title}</h3>
                    </div>

                    <p className="text-muted text-base leading-relaxed max-w-md">{step.description}</p>
                  </div>
                );
              })}
            </div>

            {/* Right: Image area — constrained to grid cell height */}
            <div className="relative h-full">
              {STEPS.map((step, index) => {
                const isActive = index === activeStep;
                return (
                  <div
                    key={step.number}
                    className="absolute inset-0 flex items-center justify-center transition-all duration-700 ease-out"
                    style={{
                      opacity: isActive ? 1 : 0,
                      transform: isActive ? "scale(1)" : "scale(0.95)",
                    }}
                  >
                    <div className="w-full max-h-full aspect-[4/3] relative rounded-2xl border border-border bg-surface overflow-hidden">
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="absolute inset-0 h-full w-full text-border"
                      >
                        <line x1="0" y1="0" x2="100" y2="100" stroke="currentColor" strokeWidth="0.5" />
                        <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" strokeWidth="0.5" />
                      </svg>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step indicators — dots — fixed at bottom */}
          <div className="flex items-center justify-center gap-3 mt-6 flex-shrink-0">
            {STEPS.map((step, index) => (
              <button
                key={step.number}
                className={`transition-all duration-500 rounded-full ${
                  index === activeStep
                    ? "w-10 h-2.5 bg-accent"
                    : "w-2.5 h-2.5 bg-foreground/20 hover:bg-foreground/40"
                }`}
                aria-label={`Step ${step.number}: ${step.title}`}
                onClick={() => {
                  // Scroll to the position for this step
                  if (sectionRef.current) {
                    const sectionTop = sectionRef.current.offsetTop;
                    const sectionHeight = sectionRef.current.offsetHeight;
                    const viewportHeight = window.innerHeight;
                    const scrollableHeight = sectionHeight - viewportHeight;
                    const targetScroll = sectionTop + ((index + 0.5) / STEPS.length) * scrollableHeight;
                    window.scrollTo({ top: targetScroll, behavior: "smooth" });
                  }
                }}
              />
            ))}
          </div>

          {/* Bottom callout */}
          <div className="mt-4 text-center flex-shrink-0">
            <p className="text-muted text-sm">
              No cost monthly. No passwords.{" "}
              <Link href="/explore" className="text-accent font-medium hover:underline">
                Learn more →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
