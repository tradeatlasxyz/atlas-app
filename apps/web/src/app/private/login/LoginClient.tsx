"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Nav } from "@/components/nav";

export default function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(() => searchParams.get("next") || "/private/strategies", [searchParams]);

  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/private/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        setError(payload?.msg || "Login failed.");
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="card p-6">
          <h1 className="text-xl font-semibold">Private Access</h1>
          <p className="text-sm text-muted mt-1">Enter the password to view strategies.</p>

          <form className="mt-6 space-y-3" onSubmit={onSubmit}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full bg-surface rounded-lg px-3 py-2 text-sm"
              autoComplete="current-password"
            />
            {error && (
              <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-2">
                {error}
              </div>
            )}
            <button className="btn-primary w-full" type="submit" disabled={isSubmitting || !password.trim()}>
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
        <div className="text-xs text-muted mt-4 text-center">
          Tip: set <span className="font-mono">PRIVATE_AREA_PASSWORD</span> in your server environment.
        </div>
      </div>
    </div>
  );
}
