"use client";

import { useState } from "react";
import Image from "next/image";
import { BrandLogo } from "@/components/BrandLogo";
import { BRAND_ASSETS, BRAND_NAME, HERO_BADGE, HERO_HEADLINE, TAGLINE } from "@/config/brand";

export default function ComingSoonPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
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
      setMessage(data.alreadyExists 
        ? "You're already on the waitlist!" 
        : "Thanks! We'll notify you when we launch.");
      setEmail("");
    } catch {
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  };
  const headlineParts = HERO_HEADLINE.split(" of ");
  const headlineTop = headlineParts[0] || HERO_HEADLINE;
  const headlineRest = headlineParts.slice(1).join(" of ");
  const headlineBottom = headlineRest ? `of ${headlineRest}` : "";

  return (
    <div className="min-h-screen flex flex-col">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -right-24 top-1/2 -translate-y-1/2 w-[560px] md:w-[820px] opacity-15 dark:opacity-20">
          <Image src={BRAND_ASSETS.markAccent} alt="" width={1200} height={650} className="w-full h-auto rotate-6" priority />
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-accent/10 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 max-w-7xl mx-auto w-full px-4 py-6">
        <BrandLogo size={36} variant="full" priority />
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4">
        <div className="text-center max-w-3xl mx-auto">
          {/* Coming Soon Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 mb-8">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            <span className="text-sm text-accent font-medium">Coming Soon</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-light mb-6 leading-[0.95] tracking-tight">
            <span className="block">{headlineTop}</span>
            {headlineBottom && <span className="block">{headlineBottom}</span>}
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-muted mb-10 max-w-2xl mx-auto">
            {TAGLINE} {HERO_BADGE}
          </p>

          {/* Email signup form */}
          <div className="max-w-md mx-auto mb-12">
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
                disabled={status === "loading"}
                className="flex-1 px-4 py-3 rounded-xl bg-card border border-border text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={status === "loading"}
                className="btn-primary px-6 py-3 rounded-xl font-semibold whitespace-nowrap disabled:opacity-50"
              >
                {status === "loading" ? "..." : "Get Notified"}
              </button>
            </form>
            {status === "success" && (
              <p className="text-sm text-green-400 mt-3">{message}</p>
            )}
            {status === "error" && (
              <p className="text-sm text-red-400 mt-3">{message}</p>
            )}
            {status === "idle" && (
              <p className="text-sm text-muted mt-3">
                Be the first to know when we launch. No spam, ever.
              </p>
            )}
          </div>

          {/* Features preview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            <div className="card p-6">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-accent/20 to-accent2/20 flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">AI-Evolved Strategies</h3>
              <p className="text-sm text-muted">
                Algorithms generate and test thousands of trading strategies automatically.
              </p>
            </div>

            <div className="card p-6">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-accent/20 to-accent2/20 flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Rigorous Curation</h3>
              <p className="text-sm text-muted">
                Only strategies passing strict Sharpe ratio and drawdown thresholds deploy.
              </p>
            </div>

            <div className="card p-6">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-accent/20 to-accent2/20 flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Real Yield</h3>
              <p className="text-sm text-muted">
                Vaults trade real assets. Revenue flows to depositors and stakers.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-8 border-t border-border">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <BrandLogo size={24} variant="full" />

            {/* Social links */}
            <div className="flex items-center gap-4">
              <a
                href="/x"
                className="text-muted hover:text-accent transition-colors"
                aria-label="X"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>

            <p className="text-sm text-muted">
              © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
