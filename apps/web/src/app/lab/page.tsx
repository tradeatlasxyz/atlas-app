"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Nav } from "@/components/nav";
import { StrategyGenerator } from "@/components/StrategyGenerator";
import { StrategyResults } from "@/components/StrategyResults";
import { generateStrategy, type StrategyParams, type StrategyResult } from "@/lib/strategy-api";

function LabContent() {
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<StrategyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Handle shared strategies from URL
  useEffect(() => {
    const shareId = searchParams.get("share");
    if (shareId) {
      try {
        const storageKey = `strategy-share-${shareId}`;
        const storedStrategy = localStorage.getItem(storageKey);
        
        if (storedStrategy) {
          const parsedStrategy = JSON.parse(storedStrategy) as StrategyResult;
          setResult(parsedStrategy);
          // Clear the share param from URL for cleaner URLs
          const url = new URL(window.location.href);
          url.searchParams.delete("share");
          window.history.replaceState({}, "", url.toString());
        } else {
          setError("Shared strategy not found or expired");
        }
      } catch (err) {
        setError("Failed to load shared strategy");
        console.error("Error loading shared strategy:", err);
      }
    }
  }, [searchParams]);

  const handleGenerate = async (params: StrategyParams) => {
    setIsLoading(true);
    setError(null);

    try {
      const strategy = await generateStrategy(params);
      setResult(strategy);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate strategy");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateAnother = () => {
    setResult(null);
  };

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      {/* Hero */}
      <section className="py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="inline-block px-4 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
              The Strategy Lab
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-light tracking-tight leading-[0.95] mb-6">
              Generate AI-Evolved{" "}
              <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">
                Trading Strategies
              </span>
            </h1>
            <p className="text-lg text-muted">
              Configure your parameters and let our AI generate and backtest thousands of strategy variations. 
              Only the best make it through.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="pb-20">
        <div className="max-w-7xl mx-auto px-4">
          {error && (
            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400">
              {error}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Generator */}
            <StrategyGenerator onGenerate={handleGenerate} isLoading={isLoading} />

            {/* Results or Placeholder */}
            {result ? (
              <StrategyResults result={result} onGenerateAnother={handleGenerateAnother} />
            ) : (
              <div className="card p-8 flex flex-col items-center justify-center text-center min-h-[500px]">
                <div className="w-20 h-20 mb-6 rounded-full bg-accent/10 flex items-center justify-center">
                  <svg className="w-10 h-10 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold mb-2">No Results Yet</h3>
                <p className="text-muted max-w-sm">
                  Configure your strategy parameters and click &quot;Generate Strategy&quot; to see the AI-evolved results.
                </p>

                {/* Stats */}
                <div className="mt-8 pt-8 border-t border-border w-full">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-bold text-accent">50K+</p>
                      <p className="text-xs text-muted">Strategies Tested</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-accent">&lt;1%</p>
                      <p className="text-xs text-muted">Pass Curation</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-accent">24/7</p>
                      <p className="text-xs text-muted">AI Evolution</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Info Section */}
      <section className="py-16 bg-background-secondary">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-accent/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Instant Backtesting</h3>
              <p className="text-sm text-muted">
                Each strategy is tested against years of historical data in seconds.
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-accent/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Strict Curation</h3>
              <p className="text-sm text-muted">
                Only strategies meeting Sharpe, drawdown, and win rate thresholds can be deployed.
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-accent/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">Deploy to Vault</h3>
              <p className="text-sm text-muted">
                Winning strategies can be deployed as live trading vaults with one click.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
          <p>⚠️ All backtest results are simulated. Past performance does not guarantee future results.</p>
        </div>
      </footer>
    </div>
  );
}

export default function LabPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <Nav />
        </div>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-muted">Loading...</div>
        </div>
      </div>
    }>
      <LabContent />
    </Suspense>
  );
}
